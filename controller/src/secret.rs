//! This module has no frontend export or provisioning command. Live activation remains unavailable.
use crate::{require, Result};
use zeroize::Zeroizing;

pub struct Secret(Zeroizing<String>);
impl Secret {
    pub fn decode(bytes:&[u8])->Result<Self>{
        let text=std::str::from_utf8(bytes).map_err(|_|"Invalid protected credential encoding")?;
        Self::synthetic(text)
    }
    pub fn synthetic(value:&str) -> Result<Self> {
        require(value.len()>=24 && value.len()<=128 && value.chars().all(|c|c.is_ascii_alphanumeric()||c=='-'||c=='_'),"Invalid controller credential format")?;
        Ok(Self(Zeroizing::new(value.into())))
    }
    /// Invoke only during a future separately authorized provisioning ceremony.
    pub fn generate() -> Self {
        use rand::RngCore;
        let mut bytes=Zeroizing::new([0u8;32]); rand::rng().fill_bytes(bytes.as_mut());
        let hex=b"0123456789abcdef";let mut text=Zeroizing::new(String::with_capacity(64));
        for byte in bytes.iter(){text.push(hex[(byte>>4) as usize] as char);text.push(hex[(byte&15) as usize] as char);}
        Self(text)
    }
    pub fn with_cli_arguments<T>(&self, block:&str, blocked:bool, use_once:impl FnOnce(&[&str])->T) -> Result<T> {
        require(crate::valid_block(block),"Invalid protected block name")?;
        // The official CLI necessarily exposes this plaintext argument to sufficiently privileged process inspection.
        Ok(use_once(&[match blocked {true=>"-start",false=>"-stop"},block,"-password",&self.0]))
    }
    pub fn bytes(&self) -> &[u8] { self.0.as_bytes() }
}

#[cfg(windows)]
pub fn protect(bytes:&[u8]) -> Result<Vec<u8>> { crypt(bytes,true) }
#[cfg(windows)]
pub fn unprotect(bytes:&[u8]) -> Result<Zeroizing<Vec<u8>>> { Ok(Zeroizing::new(crypt(bytes,false)?)) }
#[cfg(windows)]
fn crypt(bytes:&[u8], encrypt:bool) -> Result<Vec<u8>> {
    use windows_sys::Win32::{Security::Cryptography::*,Foundation::LocalFree};
    require(!bytes.is_empty()&&bytes.len()<=4096,"Invalid protected credential size")?;
    let input=CRYPT_INTEGER_BLOB { cbData:bytes.len() as u32,pbData:bytes.as_ptr() as *mut u8 };
    let mut output:CRYPT_INTEGER_BLOB=unsafe{std::mem::zeroed()};
    let success=unsafe{match encrypt {
        true=>CryptProtectData(&input,std::ptr::null(),std::ptr::null(),std::ptr::null(),std::ptr::null(),CRYPTPROTECT_UI_FORBIDDEN,&mut output),
        false=>CryptUnprotectData(&input,std::ptr::null_mut(),std::ptr::null(),std::ptr::null(),std::ptr::null(),CRYPTPROTECT_UI_FORBIDDEN,&mut output),
    }};
    require(success!=0,"Windows credential protection failed")?;
    let copy=unsafe{std::slice::from_raw_parts(output.pbData,output.cbData as usize)}.to_vec();
    // DPAPI is user-scoped, not machine-scoped. A future service must run under its own identity.
    unsafe{std::ptr::write_bytes(output.pbData,0,output.cbData as usize);LocalFree(output.pbData.cast());}
    Ok(copy)
}

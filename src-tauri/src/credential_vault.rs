use zeroize::Zeroizing;

#[cfg(windows)]
unsafe fn copy_blob(pointer:*const u8,length:u32)->Result<Zeroizing<Vec<u8>>,String>{
 match !pointer.is_null()&&length>0&&length<=windows_sys::Win32::Security::Credentials::CRED_MAX_CREDENTIAL_BLOB_SIZE {true=>Ok(Zeroizing::new(unsafe{std::slice::from_raw_parts(pointer,length as usize)}.to_vec())),false=>Err("CredentialSizeInvalid".into())}
}

#[cfg(windows)]
pub fn read(target:&str)->Result<Option<Zeroizing<String>>,String>{
 use windows_sys::Win32::{Security::Credentials::*,Foundation::{GetLastError,ERROR_NOT_FOUND}};
 let name:Vec<u16>=target.encode_utf16().chain(Some(0)).collect();let mut pointer=std::ptr::null_mut();
 match unsafe{CredReadW(name.as_ptr(),CRED_TYPE_GENERIC,0,&mut pointer)} {
  0=>match unsafe{GetLastError()} {ERROR_NOT_FOUND=>Ok(None),_=>Err("CredentialReadFailed".into())},
  _=>{let credential=unsafe{&*pointer};let bytes=unsafe{copy_blob(credential.CredentialBlob,credential.CredentialBlobSize)};
   unsafe{CredFree(pointer.cast())};let bytes=bytes?;std::str::from_utf8(&bytes).map(|s|Some(Zeroizing::new(s.to_owned()))).map_err(|_|"CredentialEncodingInvalid".into())}
 }
}
#[cfg(windows)]
pub fn write(target:&str,secret:&str)->Result<(),String>{
 use windows_sys::Win32::Security::Credentials::*;
 match !secret.is_empty()&&secret.len()<=CRED_MAX_CREDENTIAL_BLOB_SIZE as usize {
  false=>Err("CredentialSizeInvalid".into()),
  true=>{let mut name:Vec<u16>=target.encode_utf16().chain(Some(0)).collect();let mut credential:CREDENTIALW=unsafe{std::mem::zeroed()};
   credential.Type=CRED_TYPE_GENERIC;credential.TargetName=name.as_mut_ptr();credential.CredentialBlobSize=secret.len() as u32;credential.CredentialBlob=secret.as_ptr() as *mut u8;credential.Persist=CRED_PERSIST_LOCAL_MACHINE;
   match unsafe{CredWriteW(&credential,0)} {0=>Err("CredentialWriteFailed".into()),_=>Ok(())}}
 }
}
#[cfg(windows)]
pub fn delete(target:&str)->Result<(),String>{
 use windows_sys::Win32::{Security::Credentials::*,Foundation::{GetLastError,ERROR_NOT_FOUND}};
 let name:Vec<u16>=target.encode_utf16().chain(Some(0)).collect();
 match unsafe{CredDeleteW(name.as_ptr(),CRED_TYPE_GENERIC,0)} {0=>match unsafe{GetLastError()} {ERROR_NOT_FOUND=>Ok(()),_=>Err("CredentialDeleteFailed".into())},_=>Ok(())}
}
#[cfg(not(windows))]
pub fn read(_: &str)->Result<Option<Zeroizing<String>>,String>{Err("WindowsCredentialStorageRequired".into())}
#[cfg(not(windows))]
pub fn write(_: &str,_:&str)->Result<(),String>{Err("WindowsCredentialStorageRequired".into())}
#[cfg(not(windows))]
pub fn delete(_: &str)->Result<(),String>{Err("WindowsCredentialStorageRequired".into())}

#[cfg(test)] mod quals {
 #[cfg(windows)]
 #[test] fn empty_null_or_oversized_os_blobs_are_rejected_before_dereference(){let bytes=b"x";unsafe{assert!(super::copy_blob(std::ptr::null(),0).is_err());assert!(super::copy_blob(std::ptr::null(),1).is_err());assert!(super::copy_blob(bytes.as_ptr(),0).is_err());assert!(super::copy_blob(bytes.as_ptr(),u32::MAX).is_err());assert_eq!(super::copy_blob(bytes.as_ptr(),1).unwrap().as_slice(),bytes);}}
 #[test] fn synthetic_credentials_round_trip_without_profile_files(){
  let target=format!("com.jeqqi.qualification.{}",rand::random::<u128>());
  assert!(super::read(&target).unwrap().is_none());super::write(&target,"synthetic-qualification-only").unwrap();
  assert_eq!(super::read(&target).unwrap().unwrap().as_str(),"synthetic-qualification-only");
  super::delete(&target).unwrap();assert!(super::read(&target).unwrap().is_none());
 }
}

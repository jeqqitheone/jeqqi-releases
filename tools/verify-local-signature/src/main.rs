use base64::{Engine, engine::general_purpose::STANDARD};
use minisign_verify::{PublicKey, Signature};
use std::{env, fs, path::Path};

// TODO: human review of command-line assertion text. Verification never reads a private key.
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let args: Vec<String> = env::args().skip(1).collect();
    assert_eq!(args.len(), 4, "Configuration, artifact, signature and version are required");
    let config: serde_json::Value = serde_json::from_slice(&fs::read(&args[0])?)?;
    assert_eq!(config["identifier"], "com.jeqqi.desktop");
    assert_eq!(config["version"], args[3]);
    assert_eq!(config["plugins"]["updater"]["requireSignedVersion"], true);
    let key_text = String::from_utf8(STANDARD.decode(config["plugins"]["updater"]["pubkey"].as_str().unwrap())?)?;
    let signature_text = String::from_utf8(STANDARD.decode(fs::read_to_string(&args[2])?.trim())?)?;
    let key = PublicKey::decode(&key_text)?;
    let signature = Signature::decode(&signature_text)?;
    key.verify(&fs::read(&args[1])?, &signature, false)?;
    let filename = Path::new(&args[1]).file_name().unwrap().to_str().unwrap();
    assert!(signature.trusted_comment().split('\t').any(|field| field == format!("version:{}", args[3])), "Signed version does not match");
    assert!(signature.trusted_comment().split('\t').any(|field| field == format!("file:{filename}")), "Signed filename does not match");
    println!("{}", serde_json::json!({"verified":true,"version":args[3],"trustedComment":signature.trusted_comment()}));
    Ok(())
}

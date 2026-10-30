use base64::{Engine,engine::general_purpose::URL_SAFE_NO_PAD};
use sha2::{Digest,Sha256};
use serde_json::{Value,json};
use tauri::{AppHandle,WebviewWindow};
use tokio::io::{AsyncReadExt,AsyncWriteExt};
use reqwest::{Method,Url};
use crate::{connections as transport,credential_vault as vault};

pub fn pkce(verifier:&str)->String{URL_SAFE_NO_PAD.encode(Sha256::digest(verifier.as_bytes()))}
pub fn callback_code(target:&str,state:&str)->Result<String,String>{
 let url=Url::parse(&format!("http://127.0.0.1{target}")).map_err(|_|"GoogleCallbackInvalid")?;
 let pairs:Vec<_>=url.query_pairs().collect();
 match url.path()=="/oauth/callback"&&pairs.iter().filter(|(k,_)|k=="state").count()==1&&pairs.iter().find(|(k,_)|k=="state").is_some_and(|(_,v)|v==state)&&pairs.iter().filter(|(k,_)|k=="code").count()==1&& !pairs.iter().any(|(k,_)|k=="error") {
  true=>Ok(pairs.iter().find(|(k,_)|k=="code").unwrap().1.to_string()),false=>Err("GoogleConsentOrStateInvalid".into())
 }
}
pub fn callback_request(request:&str,port:u16)->Result<String,String>{
 let mut lines=request.split("\r\n");let line:Vec<_>=lines.next().unwrap_or("").split_whitespace().collect();
 let hosts:Vec<_>=lines.filter_map(|line|line.split_once(':')).filter(|(key,_)|key.eq_ignore_ascii_case("host")).collect();
 match line.len()==3&&line[0]=="GET"&&line[1].starts_with("/oauth/callback?")&&line[2]=="HTTP/1.1"&&hosts.len()==1&&hosts[0].1.trim()==format!("127.0.0.1:{port}"){true=>Ok(line[1].to_owned()),false=>Err("GoogleCallbackRequestInvalid".into())}
}
pub fn authorization(client_id:&str,redirect:&str,state:&str,verifier:&str)->Url{
 let mut url=Url::parse("https://accounts.google.com/o/oauth2/v2/auth").unwrap();
 url.query_pairs_mut().extend_pairs([("client_id",client_id),("redirect_uri",redirect),("response_type","code"),("scope","openid email profile"),("state",state),("code_challenge",pkce(verifier).as_str()),("code_challenge_method","S256"),("access_type","offline"),("prompt","consent")]);url
}
#[cfg(windows)]
pub(crate) fn open_browser(url:&Url)->Result<(),String>{
 use windows_sys::Win32::UI::{Shell::ShellExecuteW,WindowsAndMessaging::SW_SHOWNORMAL};
 let url:Vec<u16>=url.as_str().encode_utf16().chain(Some(0)).collect();let verb:Vec<u16>="open".encode_utf16().chain(Some(0)).collect();
 match unsafe{ShellExecuteW(std::ptr::null_mut(),verb.as_ptr(),url.as_ptr(),std::ptr::null(),std::ptr::null(),SW_SHOWNORMAL)} as isize {n if n>32=>Ok(()),_=>Err("GoogleSystemBrowserFailed".into())}
}
#[cfg(not(windows))]
pub(crate) fn open_browser(_: &Url)->Result<(),String>{Err("SystemBrowserPlatformUnsupported".into())}
fn token_fields<'a>(fields:&[(&'a str,&'a str)],secret:Option<&'a str>)->Vec<(&'a str,&'a str)>{fields.iter().copied().chain(secret.map(|value|("client_secret",value))).collect()}
fn token_error(status:u16,value:&Value)->String{
 let code=match value["error"].as_str(){Some(code @ ("invalid_request"|"invalid_client"|"invalid_grant"|"unauthorized_client"|"unsupported_grant_type"|"invalid_scope"|"access_denied"|"temporarily_unavailable"|"server_error"))=>code,_=>"OAuthError"};
 let detail=match value["error_description"].as_str(){Some("client_secret is missing.")=>":ClientSecretRequired",_=>""};format!("GoogleTokenHttp{status}:{code}{detail}")
}
async fn token(app:&AppHandle,config:&transport::Config,fields:&[(&str,&str)])->Result<Value,String>{
 let secret=vault::read(&transport::target(app,"google-client",config)?)?;
 let response=transport::client()?.post("https://oauth2.googleapis.com/token").form(&token_fields(fields,secret.as_deref().map(String::as_str))).send().await.map_err(|_|"GoogleTokenNetworkFailed")?;
 let status=response.status();let value:Value=response.json().await.map_err(|_|"GoogleTokenResponseInvalid")?;
 match status.is_success(){true=>Ok(value),false=>Err(token_error(status.as_u16(),&value))}
}
pub async fn access(app:&AppHandle)->Result<String,String>{
 let config=transport::config(app)?;let client=config.google_client_id.as_deref().ok_or("GoogleDesktopClientRequired")?;
 let refresh=vault::read(&transport::target(app,"google",&config)?)?.ok_or("GoogleNotConnected")?;
 let response=token(app,&config,&[("client_id",client),("grant_type","refresh_token"),("refresh_token",&refresh)]).await?;
 response["access_token"].as_str().map(str::to_owned).ok_or("GoogleTokenMissing".into())
}
async fn avatar(source:Option<&str>)->Option<String>{
 let url=transport::https(source?).ok()?;let host=url.host_str()?;
 match host.ends_with(".googleusercontent.com"){true=>(),false=>return None}
 let mut response=transport::client().ok()?.get(url).send().await.ok()?;
 let mime=response.headers().get("Content-Type")?.to_str().ok()?.split(';').next()?.to_owned();
 match response.status().is_success()&&["image/jpeg","image/png"].contains(&mime.as_str()){true=>(),false=>return None}
 let mut bytes=Vec::new();while let Some(chunk)=response.chunk().await.ok()?{match bytes.len()+chunk.len()<=262144{true=>bytes.extend_from_slice(&chunk),false=>return None}}
 Some(format!("data:{mime};base64,{}",base64::engine::general_purpose::STANDARD.encode(bytes)))
}
async fn identity(access_token:&str)->Result<Value,String>{
 let (profile,_)=transport::request(&transport::client()?,Method::GET,transport::https("https://openidconnect.googleapis.com/v1/userinfo")?,Some(access_token),None,false).await?;
 match profile["email_verified"].as_bool()==Some(true)&&profile["sub"].as_str().is_some_and(|s|!s.is_empty())&&profile["email"].as_str().is_some_and(|s|s.contains('@')) {
  true=>Ok(json!({"subject":profile["sub"],"email":profile["email"],"name":profile["name"].as_str().unwrap_or(""),"photoUrl":avatar(profile["picture"].as_str()).await})),false=>Err("GoogleIdentityInvalid".into())
 }
}
#[tauri::command]
pub async fn google_identity(app:AppHandle,window:WebviewWindow)->Result<Option<Value>,String>{
 transport::main_only(&window)?;let config=transport::config(&app)?;
 match config.google_client_id.as_ref(){None=>Ok(None),Some(_)=>match vault::read(&transport::target(&app,"google",&config)?)? {None=>Ok(None),Some(_)=>Ok(Some(identity(&access(&app).await?).await?))}}
}
#[tauri::command]
pub async fn google_connect(app:AppHandle,window:WebviewWindow)->Result<Value,String>{
 transport::main_only(&window)?;let config=transport::config(&app)?;let client_id=config.google_client_id.as_deref().ok_or("GoogleDesktopClientRequired")?;
 let listener=tokio::net::TcpListener::bind("127.0.0.1:0").await.map_err(|_|"GoogleLoopbackBindFailed")?;
 let address=listener.local_addr().map_err(|_|"GoogleLoopbackBindFailed")?;
 let redirect=format!("http://127.0.0.1:{}/oauth/callback",address.port());
 let verifier=zeroize::Zeroizing::new(URL_SAFE_NO_PAD.encode(rand::random::<[u8;32]>()));let state=URL_SAFE_NO_PAD.encode(rand::random::<[u8;32]>());
 open_browser(&authorization(client_id,&redirect,&state,&verifier))?;
 let (mut socket,peer)=tokio::time::timeout(std::time::Duration::from_secs(180),listener.accept()).await.map_err(|_|"GoogleAuthorizationTimeout")?.map_err(|_|"GoogleLoopbackFailed")?;
 match peer.ip().is_loopback(){true=>(),false=>return Err("GoogleCallbackPeerInvalid".into())}
 let request=tokio::time::timeout(std::time::Duration::from_secs(10),async {
  let mut bytes=Vec::new();let mut buffer=[0u8;1024];
  while !bytes.ends_with(b"\r\n\r\n") {let size=socket.read(&mut buffer).await.map_err(|_|"GoogleCallbackReadFailed")?;match size>0&&bytes.len()+size<=8192{true=>bytes.extend_from_slice(&buffer[..size]),false=>return Err("GoogleCallbackSizeInvalid")}}
  String::from_utf8(bytes).map_err(|_|"GoogleCallbackEncodingInvalid")
 }).await.map_err(|_|"GoogleCallbackTimeout")??;
 let target=callback_request(&request,address.port())?;
 let code=callback_code(&target,&state)?;
 // TODO: human review of Latin browser callback copy.
 let body="Authorization received. You can return to J.E.Q.Q.I.";
 socket.write_all(format!("HTTP/1.1 200 OK\r\nContent-Type: text/plain; charset=utf-8\r\nCache-Control: no-store\r\nConnection: close\r\nContent-Length: {}\r\n\r\n{body}",body.len()).as_bytes()).await.map_err(|_|"GoogleCallbackResponseFailed")?;
 drop(socket);drop(listener);
 let response=token(&app,&config,&[("client_id",client_id),("code",&code),("code_verifier",&verifier),("redirect_uri",&redirect),("grant_type","authorization_code")]).await?;
 let access=zeroize::Zeroizing::new(response["access_token"].as_str().ok_or("GoogleTokenMissing")?.to_owned());
 let profile=identity(&access).await?;let refresh=zeroize::Zeroizing::new(response["refresh_token"].as_str().ok_or("GoogleRefreshTokenMissing")?.to_owned());
 vault::write(&transport::target(&app,"google",&config)?,&refresh)?;Ok(profile)
}
pub async fn firebase(app:&AppHandle)->Result<(String,String,String,String),String>{
 let config=transport::config(app)?;let key=config.firebase_api_key.as_deref().ok_or("FirebasePublicApiKeyRequired")?;let project=config.firebase_project.as_deref().ok_or("FirebaseProjectRequired")?;
 let access=zeroize::Zeroizing::new(access(app).await?);
 let subject=identity(&access).await?["subject"].as_str().ok_or("GoogleSubjectMissing")?.to_owned();
 let body={let mut encoded=url::form_urlencoded::Serializer::new(String::new());encoded.append_pair("access_token",&access).append_pair("providerId","google.com");encoded.finish()};
 let (result,_)=transport::request(&transport::client()?,Method::POST,transport::https(&format!("https://identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key={key}"))?,None,Some(json!({"postBody":body,"requestUri":"http://localhost","returnSecureToken":true})),false).await?;
 let (uid,token)=firebase_identity(&result,project,&subject)?;
 Ok((project.to_owned(),uid,token,subject))
}
fn firebase_identity(result:&Value,project:&str,subject:&str)->Result<(String,String),String>{
 let uid=result["localId"].as_str().ok_or("FirebaseUidMissing")?;let token=result["idToken"].as_str().ok_or("FirebaseTokenMissing")?;
 let parts:Vec<_>=token.split('.').collect();
 match parts.len()==3&&parts.iter().all(|s|!s.is_empty())&&token.len()<=16384{true=>(),false=>return Err("FirebaseTokenInvalid".into())}
 let claims:Value=serde_json::from_slice(&URL_SAFE_NO_PAD.decode(parts[1]).map_err(|_|"FirebaseTokenClaimsInvalid")?).map_err(|_|"FirebaseTokenClaimsInvalid")?;
 // The token comes from Firebase over HTTPS; Firestore verifies its signature. Bind that response to this project, UID and Google account.
 match !uid.is_empty()&&uid.len()<=128&&uid.bytes().all(|b|b.is_ascii_alphanumeric()||b"-_".contains(&b))
  &&result["providerId"]=="google.com"&&result["emailVerified"]==true&&result["needConfirmation"]!=true
  &&claims["aud"]==project&&claims["iss"]==format!("https://securetoken.google.com/{project}")&&claims["sub"]==uid
  &&claims["email_verified"]==true&&claims["firebase"]["sign_in_provider"]=="google.com"
  &&claims["firebase"]["identities"]["google.com"].as_array().is_some_and(|ids|ids.iter().any(|id|id==subject)) {
  true=>Ok((uid.to_owned(),token.to_owned())),false=>Err("FirebaseAccountBindingInvalid".into())
 }
}
#[cfg(test)] mod quals {
 use super::*;
 #[test] fn desktop_client_credential_is_added_to_token_exchange_and_refresh_only_when_present(){
  for fields in [vec![("client_id","public-client"),("grant_type","authorization_code"),("code","synthetic-code")],vec![("client_id","public-client"),("grant_type","refresh_token"),("refresh_token","synthetic-refresh")]]{assert_eq!(token_fields(&fields,None),fields);let secured=token_fields(&fields,Some("synthetic-client-secret"));assert_eq!(&secured[..fields.len()],&fields);assert_eq!(secured.last(),Some(&("client_secret","synthetic-client-secret")));}
 }
 #[test] fn oauth_errors_report_known_codes_without_returning_provider_payloads_or_credentials(){
  assert_eq!(token_error(400,&json!({"error":"invalid_request","error_description":"client_secret is missing."})),"GoogleTokenHttp400:invalid_request:ClientSecretRequired");
  for value in [json!({"error":"invalid_grant","error_description":"synthetic-sensitive-details","access_token":"synthetic-token"}),json!({"error":"synthetic-sensitive-details","error_description":"synthetic-sensitive-details"}),json!({"error":"invalid_client"})]{let error=token_error(400,&value);assert!(error.starts_with("GoogleTokenHttp400:"));assert!(!error.contains("synthetic"));}
 }
 fn firebase_fixture()->Value{let claims=json!({"aud":"jeqqi-c81e4","iss":"https://securetoken.google.com/jeqqi-c81e4","sub":"firebase-uid","email_verified":true,"firebase":{"sign_in_provider":"google.com","identities":{"google.com":["google-subject"]}}});json!({"localId":"firebase-uid","providerId":"google.com","emailVerified":true,"idToken":format!("e30.{}.synthetic-signature",URL_SAFE_NO_PAD.encode(serde_json::to_vec(&claims).unwrap()))})}
 #[test] fn firebase_uses_the_firebase_uid_and_binds_the_google_subject_and_project(){let response=firebase_fixture();let (uid,token)=firebase_identity(&response,"jeqqi-c81e4","google-subject").unwrap();assert_eq!(uid,"firebase-uid");assert_ne!(uid,"google-subject");assert_eq!(token,response["idToken"]);assert!(firebase_identity(&response,"another-project","google-subject").is_err());assert!(firebase_identity(&response,"jeqqi-c81e4","another-google-subject").is_err());}
 #[test] fn firebase_rejects_unlinked_unverified_pending_and_malformed_responses(){
  for (key,bad) in [("providerId",json!("password")),("emailVerified",json!(false)),("needConfirmation",json!(true)),("localId",json!("../other-owner")),("localId",json!("")),("idToken",json!("google-access-token")),("idToken",json!("header.invalid.signature"))]{let mut response=firebase_fixture();response[key]=bad;assert!(firebase_identity(&response,"jeqqi-c81e4","google-subject").is_err(),"{key}");}
  let response=firebase_fixture();let claims:Value=serde_json::from_slice(&URL_SAFE_NO_PAD.decode(response["idToken"].as_str().unwrap().split('.').nth(1).unwrap()).unwrap()).unwrap();
  for (key,bad) in [("aud",json!("another-project")),("iss",json!("https://evil.invalid")),("sub",json!("another-uid")),("email_verified",json!(false)),("firebase",json!({"sign_in_provider":"anonymous"})),("firebase",json!({"sign_in_provider":"google.com","identities":{"google.com":["another-subject"]}}))]{let mut altered=claims.clone();altered[key]=bad;let mut value=response.clone();value["idToken"]=json!(format!("e30.{}.synthetic-signature",URL_SAFE_NO_PAD.encode(serde_json::to_vec(&altered).unwrap())));assert!(firebase_identity(&value,"jeqqi-c81e4","google-subject").is_err(),"{key}");}
 }
 #[test] fn host_header_is_exact_case_insensitive_and_unique(){assert!(callback_request("GET /oauth/callback?code=x HTTP/1.1\r\nhost: 127.0.0.1:4321\r\n\r\n",4321).is_ok());for header in ["Host: evil.example","X-Host: 127.0.0.1:4321","Host: 127.0.0.1:4321.evil.example","Host: 127.0.0.1:4321\r\nHost: evil.example"]{assert!(callback_request(&format!("GET /oauth/callback?code=x HTTP/1.1\r\n{header}\r\n\r\n"),4321).is_err());}}
 #[test] fn pkce_uses_rfc7636_s256_vector(){assert_eq!(pkce("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"),"E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");}
 #[test] fn state_path_consent_and_duplicate_parameters_are_strict(){assert_eq!(callback_code("/oauth/callback?code=ok&state=expected","expected").unwrap(),"ok");for path in ["/oauth/callback?code=ok&state=evil","/wrong?code=ok&state=expected","/oauth/callback?code=a&code=b&state=expected","/oauth/callback?error=access_denied&state=expected"]{assert!(callback_code(path,"expected").is_err());}}
 #[test] fn login_uses_only_system_browser_google_and_minimal_identity_scopes(){let url=authorization("public-client","http://127.0.0.1:4321/oauth/callback","state","verifier");assert_eq!(url.host_str(),Some("accounts.google.com"));assert!(url.query_pairs().any(|(k,v)|k=="code_challenge_method"&&v=="S256"));assert!(url.query_pairs().any(|(k,v)|k=="scope"&&v=="openid email profile"));}
}

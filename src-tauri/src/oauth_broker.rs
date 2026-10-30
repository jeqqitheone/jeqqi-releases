use serde_json::{Value,json};
use tauri::{AppHandle,WebviewWindow};
use reqwest::{Client,Method,Url};
use crate::{connections as transport,credential_vault as vault,google_account};
const MARKER:&str="jeqqi-broker-v1:";
pub async fn credential(app:&AppHandle,provider:&str,config:&transport::Config)->Result<(zeroize::Zeroizing<String>,Option<String>),String>{
 let stored=vault::read(&transport::target(app,provider,config)?)?.ok_or("ConnectionNotConnected")?;
 match stored.strip_prefix(MARKER){None=>Ok((stored,None)),Some(origin)=>{
  match config.oauth_backend.as_deref().map(|s|s.trim_end_matches('/'))==Some(origin){true=>(),false=>return Err("OAuthBackendBindingChanged".into())}
  let (_,_,token,_)=google_account::firebase(app).await?;Ok((zeroize::Zeroizing::new(token),Some(format!("{}/v1/proxy/{provider}",origin.trim_end_matches('/')))))
 }}
}
pub async fn request(client:&Client,method:Method,url:Url,token:&str,body:Option<Value>,notion:bool,proxy:Option<&str>)->Result<(Value,Option<String>),String>{
 match proxy {None=>transport::request(client,method,url,Some(token),body,notion).await,Some(proxy)=>{
  let (value,_)=transport::request(client,Method::POST,transport::https(proxy)?,Some(token),Some(json!({"method":method.as_str(),"url":url.as_str(),"body":body})),false).await?;
  match value.get("data"){Some(data)=>Ok((data.clone(),value["link"].as_str().map(str::to_owned))),None=>Err("OAuthProxyResponseInvalid".into())}
 }}
}
#[tauri::command]
pub async fn connections_oauth(app:AppHandle,window:WebviewWindow,provider:String)->Result<(),String>{
 transport::main_only(&window)?;match provider.as_str(){"canvas"|"notion"=>(),_=>return Err("OAuthProviderInvalid".into())}
 let config=transport::config(&app)?;let backend=config.oauth_backend.as_deref().ok_or("OAuthConfidentialBackendRequired")?.trim_end_matches('/');let key=transport::target(&app,&provider,&config)?;
 let (_,_,token,subject)=google_account::firebase(&app).await?;let token=zeroize::Zeroizing::new(token);let client=transport::client()?;
 let (start,_)=transport::request(&client,Method::POST,transport::https(&format!("{backend}/v1/oauth/start"))?,Some(&token),Some(json!({"provider":provider,"origin":config.canvas_origin})),false).await?;
 let session=start["session"].as_str().ok_or("OAuthSessionInvalid")?;match session.len()==64&&session.bytes().all(|b|b.is_ascii_hexdigit()){true=>(),false=>return Err("OAuthSessionInvalid".into())}
 let url=transport::https(start["authorizationUrl"].as_str().ok_or("OAuthAuthorizationUrlInvalid")?)?;
 let allowed=match provider.as_str(){"notion"=>url.host_str()==Some("api.notion.com")&&url.path()=="/v1/oauth/authorize",_=>Some(url.origin().ascii_serialization())==config.canvas_origin.as_ref().map(|s|s.trim_end_matches('/').to_owned())&&url.path()=="/login/oauth2/auth"};
 match allowed{true=>(),false=>return Err("OAuthAuthorizationOriginMismatch".into())}google_account::open_browser(&url)?;
 for _ in 0..90 {tokio::time::sleep(std::time::Duration::from_secs(2)).await;
  let (value,_)=transport::request(&client,Method::GET,transport::https(&format!("{backend}/v1/oauth/session/{session}"))?,Some(&token),None,false).await?;
  match value["status"].as_str(){Some("pending")=>(),Some("connected")=>{
   let (_,_,_,current_subject)=google_account::firebase(&app).await?;match current_subject==subject{true=>return vault::write(&key,&format!("{MARKER}{backend}")),false=>return Err("OAuthAccountChanged".into())}
  },_=>return Err("OAuthAuthorizationFailed".into())}
 }Err("OAuthAuthorizationTimeout".into())
}
pub async fn disconnect(app:&AppHandle,provider:&str,config:&transport::Config)->Result<(),String>{
 let key=transport::target(app,provider,config)?;let stored=vault::read(&key)?;
 match stored.as_ref().and_then(|s|s.strip_prefix(MARKER)){None=>(),Some(origin)=>{
  match config.oauth_backend.as_deref().map(|s|s.trim_end_matches('/'))==Some(origin){true=>(),false=>return Err("OAuthBackendBindingChanged".into())}
  let (_,_,token,_)=google_account::firebase(app).await?;transport::request(&transport::client()?,Method::POST,transport::https(&format!("{origin}/v1/oauth/disconnect"))?,Some(&token),Some(json!({"provider":provider,"origin":config.canvas_origin})),false).await?;
 }}vault::delete(&key)
}

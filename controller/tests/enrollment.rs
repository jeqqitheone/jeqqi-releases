use jeqqi_work_protection::enrollment::*;
#[test] fn every_live_approval_condition_and_binding_is_required(){
 let (h,v,r)=("a".repeat(64),"b".repeat(64),"c".repeat(64));
 let a=Approval{version:1,enrollment_sha256:h.clone(),vault_sha256:v.clone(),recovery_response:r.clone(),owner_approved:true,session_zero_qualified:true,argument_exposure_qualified:true,offline_recovery_qualified:true,evidence_sha256:"d".repeat(64)};
 a.verify(&h,&v,&r).unwrap();
 for field in ["ownerApproved","sessionZeroQualified","argumentExposureQualified","offlineRecoveryQualified"]{
  let mut json=serde_json::to_value(&a).unwrap();json[field]=serde_json::json!(false);let bad:Approval=serde_json::from_value(json).unwrap();assert!(bad.verify(&h,&v,&r).is_err());
 }
 assert!(a.verify(&v,&v,&r).is_err());assert!(a.verify(&h,&h,&r).is_err());assert!(a.verify(&h,&v,&h).is_err());
}
#[test] fn config_hashes_sids_and_surprise_inputs_are_strict(){assert!(digest(&"a".repeat(64)));assert!(!digest(&"A".repeat(64)));assert!(sid("S-1-5-80-123"));assert!(!sid("S-1-5;stop"));assert!(serde_json::from_str::<Approval>(r#"{"version":1,"password":"not-an-allowed-field"}"#).is_err());}

export const MOCK_DEV_CONTROL={dev:false,realEnabled:false,canEnableReal:false,runtimeId:'browser-unavailable'};
export const coldTurkeyDevControl=async()=>MOCK_DEV_CONTROL;
export const coldTurkeyInfo=async()=>({executable:null,uiRunning:false,dev:false,error:'Windows-only feature'});
export const coldTurkeyAdapter=()=>async(blockName:string,action:string)=>({success:false,exitCode:null,error:'Windows-only feature',mock:false,dispatch:{blockName,action,args:null}});

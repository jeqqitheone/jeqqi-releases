import assert from "node:assert/strict";
import type {NativeSalahView} from "../src/frontend/utils/salah-native.ts";
import type {SalahState} from "../src/frontend/utils/salah.ts";

export const notificationStatusFixture={enabled:true,setting:"enabled",shell:5,appId:"com.jeqqi.desktop.dev",productName:"J.E.Q.Q.I. Dev",executable:"C:/isolated/jeqqi-dev.exe",historyCount:0,historyMatches:0,historyError:null};

export function nativeSalahFixture(allowed=()=>true) {
 const handlers=new Map<string,Set<(event:{payload:unknown})=>void>>();
 let record:NativeSalahView["record"]=null,notice=false;
 let revision=0;
 const view=():NativeSalahView=>({record:structuredClone(record),now:Date.now()+(record?.clock_offset??0),closeBlocked:notice,recovery:null,dev:allowed(),fresh:false,revision:++revision});
 const emit=(name:string,payload:unknown)=>handlers.get(name)?.forEach(handler=>handler({payload}));
 return {
  view,emit,
  listen:async(name:string,handler:(event:{payload:unknown})=>void)=>{const set=handlers.get(name)??new Set();handlers.set(name,set);set.add(handler);return()=>set.delete(handler);},
  invoke:async(command:string,args:Record<string,unknown>={})=>{
   switch(command){
    case "prayer_notification_status":return {...notificationStatusFixture};
    case "salah_guard_get":return view();
    case "salah_guard_begin":{
     const fresh=record?.salah.active==null;
     record={version:1,salah:structuredClone(args.salah as SalahState),simulated:args.simulatedAt!=null,clock_offset:args.simulatedAt==null?0:Number(args.simulatedAt)-Date.now()};notice=false;
     emit("jeqqi-salah-view",view());return {...view(),fresh};
    }
    case "salah_guard_request_ack":assert.ok(record?.salah.active&&view().now>=record.salah.active.minimumUntil);emit("jeqqi-salah-ack-request",null);return;
    case "salah_guard_complete":assert.ok(record);record={...record,salah:structuredClone(args.salah as SalahState)};emit("jeqqi-salah-view",view());return view();
    case "salah_guard_dev":{
     assert.ok(allowed());
     switch(args.action){
      case "reset":record=null;notice=false;emit("jeqqi-salah-dev-reset",null);break;
      case "minimum":assert.ok(record?.salah.active);record.clock_offset=record.salah.active.minimumUntil-Date.now();break;
      default:notice=record?.salah.active!=null;
     }
     emit("jeqqi-salah-view",view());return view();
    }
    default:return {dev:allowed(),canEnableReal:allowed(),realEnabled:false};
   }
  }
 };
}

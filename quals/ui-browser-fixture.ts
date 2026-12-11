import {productivity,timer,T0} from './fixtures.ts';
import {salahDefaults} from '../src/frontend/utils/salah.ts';
import {defaults,selectPreset} from '../src/frontend/utils/personalization.ts';
import type {TimerState} from '../src/shared/types.ts';

export function uiFixture(mode:TimerState['mode']='tracking_paused',theme='Purple Night',showTimes=true) {
 const store=productivity();store.tasks[0].title='Prepare the assignment and review the reading notes';
 const state=timer({mode,sessionId:'ui-qual',sessionStartedAt:T0-20*60000,totalWorkTime:15,savedBreakMinutes:25,...({working:{workStartTime:T0-2*60000,runStartedAt:T0-2*60000},breaking:{breakStartTime:T0-60000,runStartedAt:T0-60000},tracking_paused:{trackingPausedAt:T0}}[mode]??{})});
 const salah=salahDefaults();salah.settings.enabled=false;salah.settings.showTimes=showTimes;salah.settings.adhanEnabled=false;salah.settings.notificationsEnabled=false;
 const ordinary=['Light','Dark','System'].includes(theme),personal=selectPreset(defaults(),theme==='Custom'||ordinary?'Purple Night':theme);
 if(theme==='Custom'){personal.theme.preset='Custom';personal.theme.colors.accent='#fde047';}
 if(ordinary){personal.theme.enabled=false;store.appearance=theme.toLowerCase() as 'light'|'dark'|'system';}
 return {store,state,salah,personal};
}

export function installUiFixture(data:ReturnType<typeof uiFixture>) {
 const app=window as any;
 if(!sessionStorage.getItem('ui.qual.initialized')) {
  Object.entries({thirdtimer_productivity_v1:JSON.stringify(data.store),'jeqqi.timerState':JSON.stringify(data.state),'jeqqi.timerStateVersion':'1','jeqqi.salah':JSON.stringify(data.salah),'jeqqi.personalization.v1':JSON.stringify(data.personal)}).forEach(([k,v])=>localStorage.setItem(k,v));
  sessionStorage.setItem('ui.qual.initialized','true');
 }
 app.__qualCalls=[];let callback=0;
 app.isTauri=true;app.__TAURI_INTERNALS__={metadata:{currentWindow:{label:'main'},currentWebview:{label:'main'}},transformCallback:()=>++callback,unregisterCallback:()=>{},invoke:async(command:string,args:unknown)=>{
  app.__qualCalls.push({command,args});
  const replies:Record<string,unknown>={work_protection:{available:false,mock:true,state:null,error:'Mock controller disconnected'},cold_turkey_dev_control:{dev:true,canEnableReal:true,realEnabled:false,runtimeId:'ui-qual'},cold_turkey_info:{dev:true,executable:null,uiRunning:false,error:null},connections_status:{config:{canvasOrigin:null,notionDatabase:null,notionDataSource:null,googleClientId:null,firebaseProject:null,firebaseApiKey:null,oauthBackend:null},canvas:false,notion:false,google:false,dev:true},google_identity:null,system_idle:{observedAt:Date.now(),lastInputAt:Date.now(),idleMillis:0},updater_info:{version:'0.1.13',availability:'ready'},'plugin:notification|is_permission_granted':false,salah_guard_get:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:true,fresh:false,revision:1},salah_guard_dev:{record:null,now:Date.now(),closeBlocked:false,recovery:null,dev:true,fresh:false,revision:1},'plugin:event|listen':1,'plugin:event|unlisten':null};
  if(!(command in replies))throw Error(`Unexpected isolated qualification IPC: ${command}`);
  return replies[command];
 }};
}

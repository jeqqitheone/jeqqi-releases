import type {TimerState} from '../src/shared/types.ts';
import {DEFAULT_STORE,createTask,beginFocus,commitFocus,appendProductivityEvent,logCheckIn,type ProductivityStore} from '../src/frontend/utils/productivity.ts';
import {activateRewards,grantReward,streakRate,rewardBalance} from '../src/frontend/utils/rewards.ts';
import {reviseEstimate,estimateView} from '../src/frontend/utils/task-estimates.ts';
import {initializeAchievements} from '../src/frontend/utils/achievements.ts';
import {transitionTracking} from '../src/frontend/utils/timer-actions.ts';
import {initialTimerState} from '../src/frontend/utils/local-startup.ts';
import {localDateKey} from '../src/frontend/utils/calendar.ts';
import {shiftCivil} from '../src/frontend/utils/adaptive-time.ts';
import {salahDefaults} from '../src/frontend/utils/salah.ts';
import {defaults,selectPreset} from '../src/frontend/utils/personalization.ts';
import {adaptiveDefaults,activity} from '../src/frontend/utils/adaptive-types.ts';
import {planSchedule} from '../src/frontend/utils/adaptive-plan.ts';
import {calendarPreferences} from '../src/frontend/utils/islamic-calendar.ts';
import {beginActivityPause,tickActivityPause,ACTIVITY_LOCK_AUTHORIZED} from '../src/frontend/utils/activity-pause.ts';
import {validateProductivity,validateTimer} from '../src/frontend/utils/accounting-validation.ts';
import {inspectFullBackup,type FullBackup} from '../src/frontend/utils/data-backup.ts';
import {upgradeCosmetics,cosmeticCount} from '../src/frontend/utils/cosmetics.ts';

export const ACCEPTANCE_SCENARIOS=['new','intermediate','longterm','grandfathered','estimates','pause'] as const;
export type AcceptanceScenario=typeof ACCEPTANCE_SCENARIOS[number];
const minute=60000;
function syntheticHistory(store:ProductivityStore,at:number){
 for(let i=0;i<250;i++){const start=at-(500-i*2)*86400000,task=createTask(`Synthetic historical assignment ${i+1}`,'School',120);task.id=`acceptance-history-${i+1}`;task.legacyCategory=null;task.createdAt=new Date(start-minute).toISOString();store={...store,tasks:[...store.tasks,task],activeTaskId:task.id};store=commitFocus(beginFocus(store,start,{mode:'working',sessionId:`acceptance-history-session-${i+1}`,sessionStartedAt:start,breakFraction:1/3,savedBreakMinutes:0}),start+120*minute);store={...store,tasks:store.tasks.map(t=>t.id===task.id?{...t,status:'completed',completedAt:new Date(start+120*minute).toISOString()}:t)};store=appendProductivityEvent(store,'task_completed',start+120*minute,{taskId:task.id});}
 return store;
}
export function acceptanceFixture(scenario:AcceptanceScenario,at:number){
 const start=at-180*minute,date=localDateKey(new Date(at)),days={new:0,intermediate:365,longterm:3650,grandfathered:0,estimates:2,pause:30}[scenario],tasks=[createTask('Synthetic assignment — locked prediction','School',60),createTask('Synthetic completed assignment — accurate prediction','School',60),createTask('Synthetic planning task — no Work yet','Personal',120)];
 tasks.forEach((t,i)=>{t.id=`acceptance-task-${i+1}`;t.legacyCategory=null;t.createdAt=new Date(start-minute).toISOString();t.dueDate=shiftCivil(date,1);t.dueTime='23:59';});
 let store:ProductivityStore={...structuredClone(DEFAULT_STORE),tasks,activeTaskId:tasks[1].id,checkInDates:Array.from({length:days},(_,i)=>shiftCivil(date,-i-(scenario==='estimates'?1:0)))};
 if(scenario==='longterm')store={...syntheticHistory(store,at),activeTaskId:tasks[1].id};
 store=activateRewards(store,start);
 const previous:TimerState={...initialTimerState(),mode:'working',workStartTime:start,sessionStartedAt:start,sessionId:'acceptance-completed-session'};
 store=commitFocus(beginFocus(store,start,previous),start+60*minute);
 store={...store,tasks:store.tasks.map(t=>t.id===tasks[1].id?{...t,status:'completed',completedAt:new Date(start+60*minute).toISOString()}:t)};
 store=appendProductivityEvent(store,'task_completed',start+60*minute,{taskId:tasks[1].id});store=grantReward(store,tasks[1].id,start+60*minute,20);
 store={...store,activeTaskId:tasks[0].id};const working:TimerState={...initialTimerState(),mode:'working',workStartTime:at-60*minute,sessionStartedAt:at-60*minute,sessionId:'acceptance-current-session',savedBreakMinutes:20};
 store=commitFocus(beginFocus(store,at-60*minute,working),at-20*minute);store=reviseEstimate(store,tasks[0].id,30,at-20*minute);
 let state=transitionTracking(working,'tracking_paused',at-20*minute).newState;
 state.savedBreakMinutes=scenario==='estimates'?-10:state.savedBreakMinutes;
 const salah=salahDefaults();salah.settings={...salah.settings,enabled:false,showTimes:true,notificationsEnabled:false,adhanEnabled:false};
 const adaptive=adaptiveDefaults();adaptive.preferences.sleep.tahajjud=false;adaptive.preferences.activityLock={enabled:false,defaultMinutes:5};adaptive.preferences.activities=[{...activity('synthetic-gym','Synthetic Gym','exercise'),mode:'fixed',time:'15:00'},{...activity('synthetic-shower','Synthetic Shower','hygiene'),mode:'relative',earliest:'00:00',latest:'23:59',anchor:{id:'synthetic-gym',edge:'end',offset:15}}];
 if(scenario==='pause'){const e=planSchedule(adaptive.preferences,salah.settings,calendarPreferences(),date,1,[],at).events.find(e=>e.activity==='lunch')!,resumed={...state,mode:'working' as const,workStartTime:at-20*minute,trackingPausedAt:null},opened=beginFocus(store,at-20*minute,resumed),pause=beginActivityPause(opened,resumed,{...e,name:'Synthetic Lunch'},at-10*minute,5,true);store=pause.store;state=tickActivityPause(pause.state,at);}
 if(['new','grandfathered'].includes(scenario)){store={...structuredClone(DEFAULT_STORE),tasks:tasks.map(t=>({...createTask('Synthetic planning assignment','School',60),id:t.id,legacyCategory:null,createdAt:new Date(start).toISOString()}))};state=initialTimerState();}
 store=initializeAchievements(store,at,{adaptive,actions:{version:1,events:[]},tutorialCompleted:false});
 if(scenario==='new')store={...store,achievements:{...store.achievements!,unlocks:{}}};
 const badge=scenario==='longterm'?'streak.3650':'collection.a.1',count=cosmeticCount(store.achievements!.unlocks);store.achievements!.selection={...store.achievements!.selection,badge:scenario==='new'?null:badge,title:scenario==='new'?null:badge,accent:count>=5?'Common':null,border:count>=100?'Common':null};
 const personal=selectPreset(defaults(),'Purple Night');for(const key of Object.keys(personal.sounds) as Array<keyof typeof personal.sounds>)personal.sounds[key]={mode:'none'};
 if(scenario==='grandfathered'){delete personal.cosmetics;personal.theme.preset='Custom';personal.theme.colors.accent='#8b5cf6';personal.motion='Reduced';personal.toasts.taskComplete.text={mode:'custom',value:'Synthetic owner completion message.'};Object.assign(personal,upgradeCosmetics(personal));delete store.achievements!.selection.cosmetics;store.achievements!.selection.border='Common';}
 validateProductivity(store);validateTimer(state);
 const backup:FullBackup=inspectFullBackup({version:1,productivity:store,timerState:state,localStorage:{'jeqqi.timerStateVersion':'1','jeqqi.salah':JSON.stringify(salah),'jeqqi.personalization.v1':JSON.stringify(personal),'jeqqi.adaptive.v1':JSON.stringify(adaptive),'jeqqi.achievement-actions.v1':JSON.stringify({version:1,events:[]}),focus_mode_enabled:'false',notifications_enabled:'false'}});
 const entries:Record<string,string>={'thirdtimer_productivity_v1':JSON.stringify(backup.productivity),'jeqqi.timerState':JSON.stringify(backup.timerState),...Object.fromEntries(Object.entries(backup.localStorage).filter((e):e is [string,string]=>typeof e[1]==='string'))};
 return {backup,entries,summary:{scenario,syntheticOnly:true,at,date,entryPage:['new','grandfathered'].includes(scenario)?'settings.html':'index.html',unlocked:cosmeticCount(store.achievements!.unlocks),checkInDays:days,checkInToday:!['new','grandfathered','estimates'].includes(scenario),multiplier:1+streakRate(days),rewardMinutes:rewardBalance(store),milestonePayments:store.achievements!.milestones.length,lockedEstimate:estimateView(store,store.tasks[0],at),liveEnforcement:ACTIVITY_LOCK_AUTHORIZED,stage:state.scheduledPause?.stage??null}};
}
export function acceleratedPauseQualification(at:number){const fixture=acceptanceFixture('pause',at),state=fixture.backup.timerState as TimerState,deadline=state.scheduledPause!.deadline,first={...state,scheduledPause:{...state.scheduledPause!,stage:'fullscreen' as const,remainingMs:300000,startedAt:at,observedAt:at,deadline:at+300000,elapsedMs:0}},before=tickActivityPause(first,at+299999),expired=tickActivityPause(first,at+300000);if(before.scheduledPause!.stage!=='fullscreen'||expired.scheduledPause!.stage!=='paused'||expired.savedBreakMinutes!==first.savedBreakMinutes||expired.totalWorkTime!==first.totalWorkTime||ACTIVITY_LOCK_AUTHORIZED)throw Error('Accelerated acceptance qualification failed.');return {beforeExpiry:'fullscreen',atExpiry:'paused',walletUnchanged:true,workUnchanged:true,nativeCalls:0,originalFixtureDeadline:deadline};}

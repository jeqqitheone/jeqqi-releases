import {useEffect,useState} from 'react';
import {createPortal} from 'react-dom';
import type {TimerState} from '../../shared/types.ts';
import {formatScheduleInstant} from '../utils/schedule-clock.ts';
import {loadSalah} from '../utils/salah.ts';
import {loadAdaptive,updateAdaptive} from '../utils/adaptive-store.ts';
import {adaptiveTick} from '../utils/adaptive-runtime.ts';
import {extensionProposal,postponeActivity,reportActivity,recoverPersonalActivities} from '../utils/adaptive-actions.ts';
import type {AdaptiveStore} from '../utils/adaptive-types.ts';
import {accountingStorage} from '../utils/accounting-storage.ts';
import {assertLocal} from '../utils/local-records.ts';
import './adaptive-schedule.css';

export function AdaptivePrompt({state,onPauseTracking}:{state:TimerState;onPauseTracking?:()=>void}) {
 const [store,setStore]=useState<AdaptiveStore|null>(null),[error,setError]=useState(''),[reason,setReason]=useState(''),[pending,setPending]=useState<string|null>(null);
 useEffect(()=>{
  let disposed=false,busy=false,stopped=false;
  const tick=async()=>{if(busy||disposed||stopped)return;busy=true;try{const loaded=loadAdaptive();const next=loaded.preferences.enabled?await adaptiveTick(Date.now()):loaded;!disposed&&setStore(next);}catch(e){stopped=true;!disposed&&setError(`Adaptive Schedule stopped: ${String(e)}. Existing data was not repaired or removed. Review the configuration, then reopen the main timer.`);}finally{busy=false;}};
  const refresh=()=>{void tick();};refresh();const interval=setInterval(refresh,15000);addEventListener('storage',refresh);addEventListener('jeqqi-adaptive',refresh);addEventListener('focus',refresh);
  return ()=>{disposed=true;clearInterval(interval);removeEventListener('storage',refresh);removeEventListener('jeqqi-adaptive',refresh);removeEventListener('focus',refresh);};
 },[]);
 const commit=async(fn:(s:AdaptiveStore)=>AdaptiveStore)=>{try{setStore(await updateAdaptive(fn));setError('');}catch(e){setError(String(e));}};
 useEffect(()=>{if(pending!==null&&state.mode==='tracking_paused'&&loadSalah().active===null){void commit(s=>{const saved=JSON.parse(accountingStorage().getItem('jeqqi.timerState')??'null') as TimerState|null;assertLocal(saved?.mode==='tracking_paused'&&saved.sessionId===state.sessionId);return reportActivity(s,pending,'start',Date.now(),state.mode,false);});setPending(null);}},[pending,state.mode]);
 if(store===null||!store.preferences.enabled)return error?createPortal(<aside className="adaptive-prompt" role="alert">{error} <a href="./adaptive.html">Review schedule</a></aside>,document.body):null;
 const now=Date.now(),salah=loadSalah().active!==null;
 const event=store.events.find(e=>e.category!=='salah'&&(e.category!=='sleep'||e.attention!==undefined)&&e.enforcement!=='none'&&e.start<=now&&e.through>now&&['planned','active'].includes(store.records[e.id]?.state??'planned')&&(store.records[e.id]?.state==='active'||store.records[e.id]?.notified.some(s=>s==='start'||s.startsWith('boundary:'))));
 if(event===undefined||salah)return null;
 const r=store.records[event.id],proposal=extensionProposal(store,event.id,now,false),exception=extensionProposal(store,event.id,now,true,reason),needsPause=!['idle','off_duty','tracking_paused'].includes(state.mode),firm=r.notified.some(s=>s.startsWith('boundary:'));
 const time=(at:number)=>formatScheduleInstant(at,event.timezone);
 if(event.enforcement==='notify')return createPortal(<aside className="adaptive-prompt adaptive-transient" role="status"><strong>{event.name}</strong><p>Your activity is scheduled now. Work tracking continues unchanged.</p><button type="button" onClick={()=>void commit(s=>reportActivity(s,event.id,'skip',Date.now(),state.mode,false))}>Dismiss</button></aside>,document.body);
 const start=()=>{if(needsPause&&onPauseTracking!==undefined){setPending(event.id);onPauseTracking();}else void commit(s=>reportActivity(s,event.id,'start',Date.now(),state.mode,false));};
 return createPortal(<aside key={`${event.id}:${r.notified.at(-1)}:${r.state}`} className={`adaptive-prompt ${firm&&event.enforcement==='interruption'?'adaptive-interruption':''} ${event.enforcement==='reminder'&&r.state==='planned'?'adaptive-transient':''}`} role="region" aria-label="Scheduled personal activity">
  <strong>{event.name}</strong><p>{r.state==='active'?'User-reported activity in progress. Tracking is not resumed automatically.':'A personal activity is due. This does not spend Break Wallet credit or start an earned Break.'}</p>
  {error&&<p role="alert">{error}</p>}
  <div className="adaptive-actions">
   <button type="button" disabled={r.state==='active'||needsPause&&(!store.preferences.hybrid.pauseOnStart||onPauseTracking===undefined)} onClick={start}>{needsPause?'Pause tracking and start':'Start now'}</button>
   <button type="button" disabled={r.state!=='active'} onClick={()=>void commit(s=>reportActivity(s,event.id,'done',Date.now(),state.mode,false))}>Report finished</button>
   <button type="button" disabled={!proposal.allowed} onClick={()=>void commit(s=>postponeActivity(s,event.id,Date.now()))}>Postpone {event.attention?.delay??store.preferences.hybrid.postpone} minutes</button>
   <button type="button" onClick={()=>void commit(s=>reportActivity(s,event.id,'skip',Date.now(),state.mode,false))}>Dismiss this occurrence</button>
  </div>
  {needsPause&&(!store.preferences.hybrid.pauseOnStart||onPauseTracking===undefined)&&<p>Return to the main timer and use Pause Tracking before starting. The explicit pause-on-start policy applies only beside the live timer.</p>}
  {!proposal.allowed&&<p>{proposal.reasons[0]}</p>}
  <details><summary>Deadline exception and recovery</summary><label>Reason<input value={reason} onChange={e=>setReason(e.target.value)} maxLength={500}/></label><p>{exception.allowed?`Proposed extension: ${exception.minutes} minutes. Sleep and fixed commitments remain unchanged.`:exception.reasons.join(' ')}</p><p>Proposed start: {time(event.start+exception.minutes*60000)}. Latest permitted start: {time(exception.latest)}. Remaining start-time allowance after this proposal: {Math.max(0,Math.floor((exception.latest-event.start)/60000)-exception.minutes)} minutes.</p><ul>{exception.changes.map(c=><li key={c.id}>{store.events.find(e=>e.id===c.id)!.name}: {time(c.before)} → {time(c.after)}</li>)}</ul><p>The listed dependents move together. All other commitments, including bedtime, stay unchanged. A blocked proposal cannot be applied.</p><button type="button" disabled={!exception.allowed} onClick={()=>void commit(s=>postponeActivity(s,event.id,Date.now(),true,reason))}>Apply reviewed exception</button><button type="button" disabled={reason.trim().length<5} onClick={()=>void commit(s=>recoverPersonalActivities(s,Date.now(),reason))}>Disable personal interruptions and record recovery</button></details>
  <a href="./adaptive.html">Open Adaptive Schedule</a>
 </aside>,document.body);
}

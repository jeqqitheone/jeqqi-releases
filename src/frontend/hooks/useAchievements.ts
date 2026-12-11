import {useEffect,useRef,useState,type Dispatch,type SetStateAction} from 'react';
import type {TimerState} from '../../shared/types.ts';
import type {ProductivityStore} from '../utils/productivity.ts';
import {accountingStorage} from '../utils/accounting-storage.ts';
import {STORAGE_KEY} from '../utils/local-records.ts';
import {advanceAchievements,mergeAchievements} from '../utils/achievements.ts';
import {loadAchievementActions} from '../utils/achievement-actions.ts';
import {loadAdaptive} from '../utils/adaptive-store.ts';
import {ADAPTIVE_KEY} from '../utils/adaptive-types.ts';
import {loadScheduleGuide} from '../utils/schedule-guide.ts';
import {settleSession,reopenSession} from '../utils/session-corrections.ts';
import {persistAccounting} from '../utils/accounting-persistence.ts';
import {cancelPendingStateSave} from '../utils/state-persistence.ts';
import {milestoneBalance} from '../utils/achievements.ts';
export function achievementContext(){return {actions:loadAchievementActions(),adaptive:localStorage.getItem(ADAPTIVE_KEY)===null?undefined:loadAdaptive(),tutorialCompleted:loadScheduleGuide().completed};}
export function useAchievements(state:TimerState,store:ProductivityStore,loading:boolean,setStore:Dispatch<SetStateAction<ProductivityStore>>,setState:Dispatch<SetStateAction<TimerState>>){
 const [error,setError]=useState(''),lastInput=useRef(-Infinity),previous=useRef(performance.now()),latest=useRef({state,store});latest.current={state,store};
 useEffect(()=>{if(loading||typeof document==='undefined'||document.hasFocus===undefined)return;let stopped=false;const touch=()=>{lastInput.current=performance.now();},tick=()=>{if(stopped)return;const current=performance.now(),elapsed=current-previous.current,active=document.visibilityState==='visible'&&document.hasFocus()&&current-lastInput.current<=60000&&elapsed>0&&elapsed<=20000;previous.current=current;try{const context=achievementContext(),at=Date.now(),r=latest.current,persisted=JSON.parse(accountingStorage().getItem(STORAGE_KEY)??'{}') as ProductivityStore,before={...r.store,achievements:mergeAchievements(r.store.achievements,persisted.achievements)},next=advanceAchievements(before,r.state,at,context,active?elapsed/60000:0);if(milestoneBalance(next)>milestoneBalance(before)){const settled=r.state.mode==='breaking'?settleSession(next,r.state,at):{store:next,state:r.state},recorded=r.state.mode==='breaking'?reopenSession(settled.store,settled.state,at):settled.store;cancelPendingStateSave();persistAccounting(recorded,settled.state);latest.current={store:recorded,state:settled.state};setStore(recorded);setState(settled.state);}else{latest.current={...r,store:next};setStore(next);}}catch(e){stopped=true;setError(`Achievement tracking stopped: ${String(e)}. Review the accounting journal before retrying.`);}};tick();const timer=setInterval(tick,15000);addEventListener('jeqqi-achievement-action',tick);addEventListener('pointerdown',touch,true);addEventListener('keydown',touch,true);addEventListener('focus',touch);return()=>{clearInterval(timer);removeEventListener('jeqqi-achievement-action',tick);removeEventListener('pointerdown',touch,true);removeEventListener('keydown',touch,true);removeEventListener('focus',touch);};},[loading,setStore,setState]);return error;
}

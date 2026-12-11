import {DEFAULT_STORE,type ProductivityStore} from '../utils/productivity.ts';
import type {TimerState} from '../../shared/types.ts';
import {requireWeb} from './workspace.ts';

export function syntheticRecords(run:string):{store:ProductivityStore;timer:TimerState}{
  requireWeb(/^[a-f0-9-]{36}$/.test(run),'Invalid synthetic qualification identifier.');
  const store=structuredClone(DEFAULT_STORE),createdAt='2026-10-01T14:00:00.000Z';
  store.tasks=Array.from({length:300},(_,index)=>({id:`synthetic-${run}-${index}`,title:`Synthetic cloud qualification ${index}`,category:'Work',legacyCategory:null,estimateMinutes:30,actualFocusMinutes:0,status:'open',createdAt,completedAt:null,dueDate:null,dueTime:null,expectedEffort:5,originalExpectedEffort:null,subtasks:[],notes:`Synthetic records only. Run ${run}. `.repeat(25)}));
  return {store,timer:{mode:'off_duty',workStartTime:null,breakStartTime:null,savedBreakMinutes:-30,breakGraceEndsAt:null,breakGraceUsed:false,breakFraction:1/3,totalWorkTime:0,totalBreakTime:0,sessionStartedAt:null}};
}

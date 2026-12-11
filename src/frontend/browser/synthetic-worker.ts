import {syntheticRecords} from './synthetic-records.ts';
import {browserSnapshot,restoreBrowserSnapshot} from './transfer.ts';
import {requireWeb} from './workspace.ts';
import {createFullBackup} from '../utils/data-backup.ts';

requireWeb(!('document' in globalThis)&&!('localStorage' in globalThis),'Synthetic restoration requires a disposable worker without persistent storage.');
class MemoryStorage implements Storage {
  private items=new Map<string,string>();
  get length(){return this.items.size;}
  key(index:number){return [...this.items.keys()][index]??null;}
  getItem(key:string){return this.items.get(key)??null;}
  setItem(key:string,value:string){this.items.set(key,String(value));}
  removeItem(key:string){this.items.delete(key);}
  clear(){this.items.clear();}
}
Object.defineProperty(globalThis,'localStorage',{value:new MemoryStorage()});
Object.defineProperty(globalThis,'window',{value:new EventTarget()});
let expected='',run='';
const operations={
  prepare(value:{run:string}){
    requireWeb(expected==='','A synthetic source was already prepared.');run=value.run;
    const {store,timer}=syntheticRecords(run);
    localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(store));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer));
    localStorage.setItem('thirdtimer_local_profile_v1',JSON.stringify({id:`synthetic-source-${run}`,displayName:'Synthetic source',createdAt:'2026-10-01T14:00:00.000Z'}));
    localStorage.setItem('jeqqi.calendar.v1',JSON.stringify({version:1,notes:[{id:`synthetic-reminder-${run}`,date:'2026-10-01',text:'Synthetic reminder only'}]}));
    expected=browserSnapshot();return {content:expected,tasks:store.tasks.length};
  },
  restore(value:{content:string}){
    requireWeb(expected!==''&&value.content===expected,'Downloaded synthetic content does not match the worker-generated source.');
    const {store,timer}=syntheticRecords(run);store.tasks=store.tasks.slice(0,1);store.tasks[0].title='Synthetic rollback destination';timer.savedBreakMinutes=42;
    localStorage.setItem('thirdtimer_productivity_v1',JSON.stringify(store));localStorage.setItem('jeqqi.timerState',JSON.stringify(timer));
    const before=browserSnapshot();restoreBrowserSnapshot(value.content,before);
    const restored=createFullBackup(),source=JSON.parse(expected);
    requireWeb(JSON.stringify(restored.productivity)===JSON.stringify(source.productivity)&&JSON.stringify(restored.timerState)===JSON.stringify(source.timerState)&&restored.localStorage['jeqqi.calendar.v1']===source.localStorage['jeqqi.calendar.v1'],'Synthetic restore changed productivity, wallet or reminder records.');
    const rollbackKey=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)!).find(key=>key.startsWith('jeqqi.web.rollback.'))!;
    const rollback=localStorage.getItem(rollbackKey)!;
    requireWeb(JSON.parse(rollback).timerState.savedBreakMinutes===42&&JSON.parse(rollback).productivity.tasks[0].title==='Synthetic rollback destination','Synthetic rollback copy is incomplete.');
    return {rollback,restoredTasks:(restored.productivity.tasks as unknown[]).length,restoredWallet:(restored.timerState as Record<string,unknown>).savedBreakMinutes,remindersPreserved:true};
  },
};
globalThis.addEventListener('message',event=>{
  const {id,action,value}=(event as MessageEvent).data;
  try{requireWeb(Object.hasOwn(operations,action),'Unknown synthetic worker operation.');const result=operations[action as keyof typeof operations](value);globalThis.postMessage({id,result});}
  catch(error){globalThis.postMessage({id,error:error instanceof Error?error.message:'Synthetic worker operation failed.'});}
});

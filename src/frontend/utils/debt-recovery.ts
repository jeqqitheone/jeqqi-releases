import type {ProductivityStore} from "./productivity.ts";
import type {TimerState} from "../../shared/types.ts";
import {assertLocal} from "./local-records.ts";
import {manualWalletBalance,walletLedgerBoundary} from "./manual-accounting.ts";
import {breakBalanceAt} from "./behavior-session.ts";
import {SPECIAL_DAILY_CAP,activateRewards} from "./rewards.ts";
import {remainingWindows,correctionCuts} from "./session-corrections.ts";
import {salahWindows,excludedMillis} from "./salah-exclusion.ts";
import {behaviorDate} from "./behavior-days.ts";
import {walletSandboxActive} from "./accounting-storage.ts";
import type {Trace} from "./break-analytics.ts";

export interface RecoverySettings {
 momentumEnabled:boolean;milestonesEnabled:boolean;momentum:[number,number,number];milestones:[number,number,number];combinedCap:number;dailyCap:number;
}
export interface RecoveryCheckpoint {cycleId:string;principal:number;paid:number;retired:number;momentum:number;chainStart:number;at:number;walletAfter:number}
export interface RecoveryBasis extends RecoveryCheckpoint {
 settings:RecoverySettings;activatedAt:number;nativeBefore:number;walletBefore:number;seenCorrections:string[];reversalBalance:number;sourceStart:number;
}
export interface RecoveryPart {from:number;to:number;date:string;workMinutes:number;baseRepaid:number;bonus:number;multiplier:number;walletBefore:number;walletAfter:number}
export interface RecoveryClaim {id:string;sessionId:string;taskId:string|null;from:number;to:number;fraction:number;basis:RecoveryBasis;parts:RecoveryPart[];bonus:number;checkpoint:RecoveryCheckpoint}
export interface RecoveryReversal {id:string;claimId:string;at:number;date:string;delta:number;entitlement:number}
export interface RecoveryData {version:1;settings:RecoverySettings;activatedAt:number;observedAt:number;checkpoint:RecoveryCheckpoint|null;claims:RecoveryClaim[];reversals:RecoveryReversal[]}
type Store=Pick<ProductivityStore,"economy">&Partial<Pick<ProductivityStore,"segments">>;
export const recoveryDefaults=():RecoverySettings=>({momentumEnabled:false,milestonesEnabled:false,momentum:[1.1,1.2,1.25],milestones:[1.05,1.1,1.2],combinedCap:1.5,dailyCap:15});
export const recoverySettings=(store:Store)=>store.economy?.recovery?.settings??recoveryDefaults();
const enabled=(s:RecoverySettings)=>s.momentumEnabled||s.milestonesEnabled;
const finite=(n:unknown):n is number=>typeof n==="number"&&Number.isFinite(n);
const minute=60000,epsilon=1e-9;
const tier=(value:number,thresholds:number[],rates:number[])=>[1,...rates][thresholds.filter(threshold=>value+epsilon>=threshold).length];
export const recoveryRate=(settings:RecoverySettings,momentum:number,paid:number,principal:number)=>Math.min(settings.combinedCap,(settings.momentumEnabled?tier(momentum,[25,50,75],settings.momentum):1)*(settings.milestonesEnabled&&principal>0?tier(paid/principal,[.25,.5,.75],settings.milestones):1));
export function validateRecoverySettings(s:RecoverySettings):void {
 assertLocal(s!==null&&typeof s==="object"&&typeof s.momentumEnabled==="boolean"&&typeof s.milestonesEnabled==="boolean");
 for(const rates of [s.momentum,s.milestones])assertLocal(Array.isArray(rates)&&rates.length===3&&rates.every((n,i)=>finite(n)&&n>=1&&n<=1.5&&(i===0||n>=rates[i-1])));
 assertLocal(finite(s.combinedCap)&&s.combinedCap>=1&&s.combinedCap<=1.5&&finite(s.dailyCap)&&s.dailyCap>=0&&s.dailyCap<=SPECIAL_DAILY_CAP);
}
export function configureRecovery(store:ProductivityStore,settings:RecoverySettings,at:number):ProductivityStore {
 validateRecoverySettings(settings);assertLocal(finite(at)&&store.openTaskStartedAt===null);
 const next=activateRewards(store,at),old=next.economy!.recovery;
 return {...next,economy:{...next.economy!,recovery:{version:1,settings:structuredClone(settings),activatedAt:at,observedAt:at,checkpoint:old?.checkpoint??null,claims:old?.claims??[],reversals:old?.reversals??[]}}};
}
export const recoveryLedgerBalance=(store:Store)=>(store.economy?.recovery?.claims??[]).reduce((sum,row)=>sum+row.bonus,0)+(store.economy?.recovery?.reversals??[]).reduce((sum,row)=>sum+row.delta,0);
export const recoveryWalletOffset=(store:ProductivityStore)=>recoveryLedgerBalance(store)-walletLedgerBoundary(store).recoveryBalance;
export const recoveryDailyUsage=(store:Store,date:string)=>(store.economy?.recovery?.claims??[]).flatMap(row=>row.parts).filter(row=>row.date===date).reduce((sum,row)=>sum+row.bonus,0);
const completionUsage=(store:Store,date:string)=>(store.economy?.grants??[]).filter(row=>row.date===date).reduce((sum,row)=>sum+row.granted,0)+(store.economy?.reversals??[]).filter(row=>row.date===date).reduce((sum,row)=>sum+row.delta,0);
type RecoveryTimer=Pick<TimerState,"mode"|"sessionId"|"sessionStartedAt"|"breakFraction">&Partial<Pick<TimerState,"savedBreakMinutes"|"workStartTime">>;

// The principal is an eligibility ceiling, not another wallet. Borrowing never raises it.
export function openRecovery(store:ProductivityStore,at:number,state?:RecoveryTimer,native?:number):ProductivityStore {
 const data=store.economy?.recovery,open=store.economy?.open;
 if(!data||!enabled(data.settings)||!open||walletSandboxActive())return store;
 assertLocal(finite(at)&&at>=data.activatedAt&&at>=open.start);
 assertLocal(native!==undefined||state!==undefined&&finite(state.savedBreakMinutes)&&finite(state.workStartTime)&&state.mode==="working");
 const nativeBefore=native??breakBalanceAt(state as TimerState,at),walletBefore=manualWalletBalance(store,nativeBefore);
 const previous=data.checkpoint;
 const cycle=previous!==null&&previous.walletAfter<0?previous:{cycleId:`recovery-cycle:${open.sessionId}:${at}`,principal:Math.max(0,-walletBefore),paid:0,retired:0,momentum:0,chainStart:at,at,walletAfter:walletBefore};
 const continuous=at===cycle.at||at>cycle.at&&excludedMillis(salahWindows(store.timelineEvents,at),cycle.at,at)>=at-cycle.at-epsilon;
 const retired=Math.min(cycle.principal-cycle.paid,cycle.retired+Math.max(0,walletBefore-cycle.walletAfter));
 const basis:RecoveryBasis={...cycle,retired,momentum:continuous?cycle.momentum:0,chainStart:continuous?cycle.chainStart:at,at,walletAfter:walletBefore,settings:structuredClone(data.settings),activatedAt:data.activatedAt,nativeBefore,walletBefore,seenCorrections:(store.sessionCorrections??[]).map(row=>row.id),reversalBalance:data.reversals.reduce((sum,row)=>sum+row.delta,0),sourceStart:open.start};
 const {recovery:_prior,...earning}=open;
 return {...store,economy:{...store.economy!,open:{...earning,...(walletBefore<0?{recovery:basis}:{})},recovery:{...data,observedAt:at,checkpoint:walletBefore<0?{cycleId:basis.cycleId,principal:basis.principal,paid:basis.paid,retired:basis.retired,momentum:basis.momentum,chainStart:basis.chainStart,at,walletAfter:walletBefore}:null}}};
}

interface Calculation {parts:RecoveryPart[];bonus:number;checkpoint:RecoveryCheckpoint}
function calculate(store:ProductivityStore,basis:RecoveryBasis,fraction:number,to:number,options:{paid?:number;momentum?:number;walletBefore?:number;allowance?:Map<string,number>;usage?:(date:string)=>{own:number;special:number}}={}):Calculation {
 const windows=remainingWindows(basis.at,to,[...salahWindows(store.timelineEvents,to),...correctionCuts(store,"work")]);
 const parts:RecoveryPart[]=[],settings=basis.settings;
 let wallet=options.walletBefore??basis.walletBefore,paid=options.paid??basis.paid,momentum=options.momentum??basis.momentum,chainStart=basis.chainStart,last=basis.at;
 const used=new Map<string,number>();
 for(const window of windows){
  const continuous=window.start===last||excludedMillis(salahWindows(store.timelineEvents,window.start),last,window.start)>=window.start-last-epsilon;
  momentum=continuous?momentum:0;chainStart=continuous?chainStart:window.start;
  for(let at=window.start;at<window.end-epsilon;){
   const date=behaviorDate(at),day=new Date(at);day.setHours(0,0,0,0);day.setDate(day.getDate()+1);
   const usage=options.usage?.(date)??{own:recoveryDailyUsage(store,date),special:completionUsage(store,date)+recoveryDailyUsage(store,date)};
   const already=used.get(date)??0;
   const available=Math.max(0,Math.min(settings.dailyCap-usage.own-already,SPECIAL_DAILY_CAP-usage.special-already,(options.allowance?.get(date)??Infinity)-already));
   const budget=Math.max(0,basis.principal-basis.retired-paid),debt=Math.max(0,-wallet);
   const multiplier=available>epsilon&&budget>epsilon&&debt>epsilon?recoveryRate(settings,momentum,paid,basis.principal):1;
   const extraRate=fraction*(multiplier-1);
   const nextMomentum=settings.momentumEnabled?[25,50,75].find(n=>n>momentum+epsilon):undefined;
   const nextMilestone=settings.milestonesEnabled?[.25,.5,.75].map(n=>n*basis.principal).find(n=>n>paid+epsilon):undefined;
   const duration=Math.min((window.end-at)/minute,(day.getTime()-at)/minute,nextMomentum===undefined?Infinity:nextMomentum-momentum,nextMilestone===undefined||budget<=epsilon?Infinity:(nextMilestone-paid)/(fraction*multiplier),debt>epsilon?debt/(fraction*multiplier):Infinity,budget>epsilon?budget/(fraction*multiplier):Infinity,extraRate>epsilon?available/extraRate:Infinity);
   assertLocal(finite(duration)&&duration>0);
   const workMinutes=duration,base=workMinutes*fraction,baseRepaid=Math.min(debt,base),bonus=Math.max(0,Math.min(base*(multiplier-1),available,Math.max(0,debt-base),Math.max(0,budget-baseRepaid)));
   const end=Math.min(window.end,at+duration*minute),walletAfter=wallet+base+bonus;
   parts.push({from:at,to:end,date,workMinutes,baseRepaid,bonus,multiplier,walletBefore:wallet,walletAfter});
   paid+=Math.min(budget,baseRepaid+bonus);momentum+=workMinutes;wallet=walletAfter;used.set(date,already+bonus);at=end;
  }
  last=window.end;
 }
 const continuousTail=to===last||excludedMillis(salahWindows(store.timelineEvents,to),last,to)>=to-last-epsilon;
 momentum=continuousTail?momentum:0;chainStart=continuousTail?chainStart:to;
 return {parts,bonus:parts.reduce((sum,row)=>sum+row.bonus,0),checkpoint:{cycleId:basis.cycleId,principal:basis.principal,paid:Math.min(basis.principal-basis.retired,paid),retired:basis.retired,momentum,chainStart,at:to,walletAfter:wallet}};
}
export function claimRecovery(store:ProductivityStore,at:number):ProductivityStore {
 const open=store.economy?.open,basis=open?.recovery,data=store.economy?.recovery;
 if(!basis||!open||!data||walletSandboxActive()||at<=basis.at)return store;
 const id=`recovery:${open.sessionId}:${basis.at}`;
 if(data.claims.some(row=>row.id===id))return store;
 assertLocal(open.source==="tracked"&&store.openTaskStartedAt!==null&&store.openTaskStartedAt<=open.start&&basis.at>=data.activatedAt&&open.start>=store.economy!.migratedAt&&finite(at));
 const result=calculate(store,basis,open.fraction,at);
 const row:RecoveryClaim={id,sessionId:open.sessionId,taskId:open.taskId,from:basis.at,to:at,fraction:open.fraction,basis:structuredClone(basis),...result};
 return {...store,economy:{...store.economy!,recovery:{...data,observedAt:at,checkpoint:result.checkpoint,claims:[...data.claims,row]}}};
}
export function projectRecovery(store:ProductivityStore,state:TimerState,at:number):ProductivityStore {
 return state.mode==="working"?claimRecovery(store,at):store;
}
// The estimate assumes future focused Work only; it is not a promised wall-clock deadline.
export function recoveryOutlook(store:ProductivityStore,state:TimerState,balance:number,at:number) {
 const projected=projectRecovery(store,state,at),data=projected.economy?.recovery,settings=recoverySettings(projected),last=data?.checkpoint;
 const debt=Math.max(0,-balance),principal=last!==null&&last!==undefined&&last.walletAfter<0?last.principal:debt;
 const paid=last!==null&&last!==undefined&&last.walletAfter<0?last.paid:0,retired=last?.retired??0;
 const salahOnly=last!==null&&last!==undefined&&at>last.at&&excludedMillis(salahWindows(store.timelineEvents,at),last.at,at)>=at-last.at-epsilon;
 const momentum=state.mode==="working"||salahOnly?last?.momentum??0:0;
 const basis:RecoveryBasis={cycleId:last?.cycleId??`forecast:${at}`,principal,paid,retired,momentum,chainStart:at,at,walletAfter:balance,settings,activatedAt:at,nativeBefore:0,walletBefore:balance,seenCorrections:[],reversalBalance:0,sourceStart:at};
 const date=behaviorDate(at),remaining=Math.max(0,Math.min(settings.dailyCap-recoveryDailyUsage(projected,date),SPECIAL_DAILY_CAP-completionUsage(projected,date)-recoveryDailyUsage(projected,date)));
 const rate=debt>0&&paid+retired<principal&&remaining>epsilon?recoveryRate(settings,momentum,paid,principal):1;
 const forecast=debt>0?calculate({...projected,timelineEvents:[]},basis,state.breakFraction,at+debt/state.breakFraction*minute):null;
 const crossing=forecast?.parts.find(p=>p.walletAfter>=-epsilon);
 const focusedMinutes=crossing===undefined?debt/state.breakFraction:(crossing.from-at)/minute+Math.max(0,-crossing.walletBefore)/(state.breakFraction*crossing.multiplier);
 return {debt,principal,paid,momentum,rate,remaining,focusedMinutes,projected,enabled:enabled(settings),milestonesEnabled:settings.milestonesEnabled};
}
export function renewRecovery(store:ProductivityStore,at:number,state?:RecoveryTimer):ProductivityStore {
 const basis=store.economy?.open?.recovery;
 if(basis===undefined&&state===undefined)return store;
 const native=basis===undefined?undefined:basis.nativeBefore+(at-basis.at)/minute*store.economy!.open!.fraction;
 return openRecovery(store,at,state,native);
}

// A correction adds a reversal now. It never edits an award or awards a retrospective increase.
export function reconcileRecovery(store:ProductivityStore,at:number):ProductivityStore {
 const data=store.economy?.recovery;
 if(!data||data.claims.length===0)return store;
 const checkpoints=new Map<string,RecoveryCheckpoint>(),allowed=new Map<string,Map<string,number>>();
 let revoked=0,last:RecoveryCheckpoint|null=null;
 for(const row of data.claims){
  const prior=checkpoints.get(row.basis.cycleId),basis=row.basis;
  const continuous=prior!==undefined&&(prior.at===row.from||excludedMillis(salahWindows(store.timelineEvents,row.from),prior.at,row.from)>=row.from-prior.at-epsilon);
  const removed=(store.sessionCorrections??[]).filter(c=>c.kind==="work"&&!basis.seenCorrections.includes(c.id)).flatMap(c=>c.slices).reduce((sum,slice)=>sum+Math.max(0,Math.min(slice.end,row.from)-slice.start)/minute*slice.fraction,0);
  const allowance=new Map<string,number>();for(const part of row.parts)allowance.set(part.date,(allowance.get(part.date)??0)+part.bonus);
  const previousUsage=(date:string)=>{const earlier=data.claims.filter(c=>c.from<row.from).flatMap(c=>c.parts).filter(p=>p.date===date).reduce((sum,p)=>sum+p.bonus,0);const rewards=(store.economy?.grants??[]).filter(g=>g.at<=row.from&&g.date===date).reduce((sum,g)=>sum+g.granted,0)+(store.economy?.reversals??[]).filter(g=>g.at<=row.from&&g.date===date).reduce((sum,g)=>sum+g.delta,0);return {own:earlier,special:earlier+rewards};};
  const result=calculate(store,basis,row.fraction,row.to,{paid:prior?.paid??basis.paid,momentum:continuous?prior!.momentum:prior===undefined?basis.momentum:0,walletBefore:basis.walletBefore-removed-Math.max(0,revoked+basis.reversalBalance),allowance,usage:previousUsage});
  const perDay=new Map<string,number>();for(const part of result.parts)perDay.set(part.date,(perDay.get(part.date)??0)+part.bonus);
  allowed.set(row.id,perDay);revoked+=row.bonus-result.bonus;checkpoints.set(basis.cycleId,result.checkpoint);last=result.checkpoint;
 }
 const reversals=[...data.reversals];
 for(const row of data.claims){
  for(const date of new Set(row.parts.map(part=>part.date))){
   const original=row.parts.filter(p=>p.date===date).reduce((sum,p)=>sum+p.bonus,0),entitlement=Math.min(original,allowed.get(row.id)?.get(date)??0),net=original+reversals.filter(r=>r.claimId===row.id&&r.date===date).reduce((sum,r)=>sum+r.delta,0),delta=Math.min(0,entitlement-net);
   delta<-1e-8&&reversals.push({id:`${row.id}:reversal:${reversals.length}`,claimId:row.id,date,at,delta,entitlement});
  }
 }
 const current=data.checkpoint,reversalDelta=reversals.reduce((sum,row)=>sum+row.delta,0)-data.reversals.reduce((sum,row)=>sum+row.delta,0);
 const retired=Math.max(last?.retired??0,current?.retired??0);
 const checkpoint=current===null||last===null?null:current.cycleId!==last.cycleId?current:{...last,retired,paid:Math.min(last.paid,last.principal-retired),at:Math.max(last.at,current.at),momentum:current.at>last.at?current.momentum:last.momentum,chainStart:current.at>last.at?current.chainStart:last.chainStart,walletAfter:current.walletAfter+reversalDelta};
 return reversals.length===data.reversals.length&&JSON.stringify(checkpoint)===JSON.stringify(data.checkpoint)?store:{...store,economy:{...store.economy!,recovery:{...data,observedAt:at,checkpoint,reversals}}};
}

export function validateRecovery(store:Store):void {
 const data=store.economy?.recovery;
 if(data===undefined)return;
 assertLocal(data!==null&&data.version===1&&finite(data.activatedAt)&&finite(data.observedAt)&&data.observedAt>=data.activatedAt);validateRecoverySettings(data.settings);
 const checkpoint=(c:RecoveryCheckpoint)=>assertLocal(c!==null&&typeof c.cycleId==="string"&&[c.principal,c.paid,c.retired,c.momentum,c.chainStart,c.at,c.walletAfter].every(finite)&&c.principal>=0&&c.paid>=0&&c.retired>=0&&c.paid+c.retired<=c.principal+1e-8&&c.momentum>=0&&c.chainStart<=c.at);
 const basisValid=(b:RecoveryBasis)=>{checkpoint(b);validateRecoverySettings(b.settings);assertLocal(finite(b.nativeBefore)&&finite(b.walletBefore)&&b.walletBefore<0&&b.walletAfter===b.walletBefore&&finite(b.sourceStart)&&b.sourceStart<=b.at&&finite(b.activatedAt)&&b.activatedAt<=b.at&&Array.isArray(b.seenCorrections)&&b.seenCorrections.every(id=>typeof id==="string")&&new Set(b.seenCorrections).size===b.seenCorrections.length&&finite(b.reversalBalance)&&b.reversalBalance<=0);};
 data.checkpoint!==null&&checkpoint(data.checkpoint);
 assertLocal(Array.isArray(data.claims)&&Array.isArray(data.reversals));
 for(const row of data.claims){
  assertLocal(row.id===`recovery:${row.sessionId}:${row.from}`&&typeof row.sessionId==="string"&&(row.taskId===null||typeof row.taskId==="string")&&finite(row.from)&&finite(row.to)&&row.to>row.from&&finite(row.fraction)&&row.fraction>0&&row.from===row.basis.at);
  validateRecoverySettings(row.basis.settings);checkpoint(row.basis);checkpoint(row.checkpoint);
  basisValid(row.basis);
  const sources=[...(store.segments??[]).map(segment=>({earning:segment.earning,end:Date.parse(segment.endedAt)})),{earning:store.economy?.open,end:Infinity}];
  assertLocal(sources.some(({earning,end})=>earning?.source==="tracked"&&earning.sessionId===row.sessionId&&earning.taskId===row.taskId&&earning.start===row.basis.sourceStart&&earning.fraction===row.fraction&&end>=row.to));
  assertLocal(finite(row.basis.nativeBefore)&&finite(row.basis.walletBefore)&&row.basis.walletBefore<0&&finite(row.basis.sourceStart)&&row.basis.sourceStart<=row.from&&row.basis.activatedAt<=row.from&&Array.isArray(row.basis.seenCorrections)&&row.basis.seenCorrections.every(id=>typeof id==="string")&&finite(row.basis.reversalBalance));
  assertLocal(Array.isArray(row.parts)&&finite(row.bonus)&&row.bonus>=0&&Math.abs(row.bonus-row.parts.reduce((sum,p)=>sum+p.bonus,0))<1e-8);
  assertLocal(row.to<=data.observedAt&&row.checkpoint.at===row.to&&row.checkpoint.cycleId===row.basis.cycleId&&row.checkpoint.principal===row.basis.principal&&row.checkpoint.retired===row.basis.retired);
  for(const part of row.parts){assertLocal([part.from,part.to,part.workMinutes,part.baseRepaid,part.bonus,part.multiplier,part.walletBefore,part.walletAfter].every(finite)&&part.to>part.from&&part.from>=row.from&&part.to<=row.to+epsilon&&part.date===behaviorDate(part.from)&&part.workMinutes>0&&part.baseRepaid>=0&&part.bonus>=0&&part.multiplier>=1&&part.multiplier<=1.5&&part.multiplier<=row.basis.settings.combinedCap&&Math.abs(part.workMinutes-(part.to-part.from)/minute)<1e-7&&Math.abs(part.walletAfter-part.walletBefore-part.workMinutes*row.fraction-part.bonus)<1e-7&&part.bonus<=Math.max(0,-part.walletBefore-part.workMinutes*row.fraction)+1e-8);}
  assertLocal(row.parts.every((p,i)=>i===0||p.from>=row.parts[i-1].to-epsilon));
  assertLocal(row.parts.every((p,i)=>Math.abs(p.baseRepaid-Math.min(Math.max(0,-p.walletBefore),p.workMinutes*row.fraction))<1e-7&&p.bonus<=p.workMinutes*row.fraction*(p.multiplier-1)+1e-7&&Math.abs(p.walletBefore-(i===0?row.basis.walletBefore:row.parts[i-1].walletAfter))<1e-7));
  const paid=row.parts.reduce((sum,p)=>sum+p.baseRepaid+p.bonus,row.basis.paid);
  assertLocal(Math.abs(row.checkpoint.paid-Math.min(row.basis.principal-row.basis.retired,paid))<1e-7&&Math.abs(row.checkpoint.walletAfter-(row.parts.at(-1)?.walletAfter??row.basis.walletBefore))<1e-7);
 }
 assertLocal(new Set(data.claims.map(row=>row.id)).size===data.claims.length&&data.claims.every((row,i)=>i===0||row.from>=data.claims[i-1].to-epsilon));
 for(const row of data.reversals){assertLocal(typeof row.id==="string"&&data.claims.some(c=>c.id===row.claimId&&c.to<=row.at&&c.parts.some(p=>p.date===row.date))&&finite(row.at)&&finite(row.delta)&&row.delta<0&&finite(row.entitlement)&&row.entitlement>=0);}
 assertLocal(new Set(data.reversals.map(row=>row.id)).size===data.reversals.length);
 for(const row of data.claims)assertLocal(row.bonus+data.reversals.filter(r=>r.claimId===row.id).reduce((sum,r)=>sum+r.delta,0)>=-1e-8);
 for(const date of new Set(data.claims.flatMap(row=>row.parts.map(p=>p.date))))assertLocal(recoveryDailyUsage(store,date)+completionUsage(store,date)<=SPECIAL_DAILY_CAP+1e-8);
 const basis=store.economy?.open?.recovery;basis!==undefined&&basisValid(basis);
}

// Historical display follows accrual windows; a reset clears the same ledger prefix as the wallet.
export function projectRecoveryTrace(trace:Trace[],store:Store):Trace[] {
 const data=store.economy?.recovery;
 if(!data||data.claims.length===0)return trace;
 const parts=data.claims.flatMap(row=>row.parts).filter(row=>row.bonus>0),reversals=[...data.reversals].sort((a,b)=>a.at-b.at),result:Trace[]=[];
 let offset=0,index=0;
 const postings=(at:number,native:number|null)=>{
  while(index<reversals.length&&reversals[index].at<=at){const row=reversals[index++],before=native===null?null:native+offset;offset+=row.delta;result.push({from:row.at,to:row.at,before,after:before===null?null:before+row.delta,kind:"adjustment",ratio:null,earned:0,taken:0});}
 };
 for(const item of trace){
  postings(item.from,item.before);
  if(item.from===item.to){
   const before=item.before===null?null:item.before+offset;offset=item.kind==="reset"?0:offset;
   result.push({...item,before,after:item.after===null?null:item.after+offset});continue;
  }
  const boundaries=[item.from,...new Set([...parts.flatMap(p=>[p.from,p.to]),...reversals.map(r=>r.at)].filter(at=>at>item.from&&at<item.to)),item.to].sort((a,b)=>a-b);
  const balance=(at:number)=>at===item.from?item.before:at===item.to?item.after:item.before===null||item.after===null||!Number.isFinite(item.to)?null:item.before+(item.after-item.before)*(at-item.from)/(item.to-item.from);
  for(let n=1;n<boundaries.length;n++){
   const from=boundaries[n-1],to=boundaries[n],before=balance(from),after=balance(to),share=Number.isFinite(item.to)?(to-from)/(item.to-item.from):0;
   const earned=parts.reduce((sum,p)=>sum+p.bonus*Math.max(0,Math.min(to,p.to)-Math.max(from,p.from))/(p.to-p.from),0),prior=offset;offset+=earned;
   result.push({...item,from,to,before:before===null?null:before+prior,after:after===null?null:after+offset,earned:item.earned===null?null:item.earned*share,taken:item.taken===null?null:item.taken*share});
   postings(to,after);
  }
 }
 return result;
}

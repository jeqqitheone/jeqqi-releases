import type { Trace } from "./break-analytics.ts";
import { manualWork,manualWalletDelta,type ManualEntry } from "./manual-accounting.ts";
import { refundedBreak } from "./work-correction-data.ts";

// Move the correction's wallet effect to its known interval for debt analysis, then
// neutralize its ledger posting. Raw traces and original wallet snapshots remain intact.
export function projectWorkDebt(trace:Trace[],entries:ManualEntry[]):Trace[] {
 const work=manualWork({manualEntries:entries}).filter(entry=>entry.correction?.treatment==="reclassify");
 const slices=work.flatMap(entry=>entry.correction!.slices.map(slice=>({entry,slice})));
 let offset=0;
 return trace.flatMap(item=>{
  const posting=work.find(entry=>entry.id===item.manualEntryId);
  const boundaries=[item.from,...[...new Set(slices.flatMap(({slice})=>[slice.start,slice.end]))].filter(at=>at>item.from&&at<item.to).sort((a,b)=>a-b),item.to];
  return boundaries.slice(1).map((to,i)=>{
   const from=boundaries[i],cover=to>from?slices.find(({slice})=>slice.start<=from&&slice.end>=to):undefined;
   const fraction=item.to===item.from?1:Number.isFinite(item.to)?(to-from)/(item.to-item.from):0;
   const balance=(at:number)=>at===item.from?item.before:at===item.to?item.after:item.before!==null&&item.after!==null?item.before+(item.after-item.before)*(at-item.from)/(item.to-item.from):null;
   const before=balance(from),after=to===item.to?item.after:balance(to),projectedBefore=before===null?null:before+offset;
   const refund=cover?refundedBreak({...cover.entry.correction!,slices:[{...cover.slice,start:from,end:to}]}):0;
   offset+=cover?(to-from)/60000/cover.entry.ratio+refund:posting?-manualWalletDelta(posting):0;
   return {...item,from,to,before:projectedBefore,after:after===null?null:after+offset,kind:cover?"work":posting?"adjustment":item.kind,ratio:cover?.entry.ratio??item.ratio,
    earned:cover?(to-from)/60000/cover.entry.ratio:item.earned===null?null:item.earned*fraction,taken:cover?0:item.taken===null?null:item.taken*fraction,
    earnedWindow:cover?{from,to,linear:true}:item.earnedWindow};
  });
 });
}

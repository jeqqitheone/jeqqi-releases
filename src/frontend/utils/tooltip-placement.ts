import {assertLocal} from "./local-records.ts";
export interface Box {x:number;y:number;width:number;height:number}
const area=(a:Box,b:Box)=>Math.max(0,Math.min(a.x+a.width,b.x+b.width)-Math.max(a.x,b.x))*Math.max(0,Math.min(a.y+a.height,b.y+b.height)-Math.max(a.y,b.y));
export function placeTooltip(anchor:Box,size:Pick<Box,"width"|"height">,view:Box,avoid:Box[]):Box&{side:string} {
 const gap=8,left=view.x+gap,top=view.y+gap,right=view.x+view.width-gap,bottom=view.y+view.height-gap;
 assertLocal([anchor,view,...avoid].every(b=>Object.values(b).every(Number.isFinite))&&size.width>0&&size.height>0&&size.width<=right-left&&size.height<=bottom-top);
 const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(n,max));
 const x=clamp(anchor.x+(anchor.width-size.width)/2,left,right-size.width),y=clamp(anchor.y+(anchor.height-size.height)/2,top,bottom-size.height);
 const vertical=avoid.filter(b=>b.x<x+size.width&&b.x+b.width>x),horizontal=avoid.filter(b=>b.y<y+size.height&&b.y+b.height>y);
 const candidates=[
  {side:"above",x,y:Math.min(anchor.y,...vertical.map(b=>b.y))-gap-size.height},
  {side:"below",x,y:Math.max(anchor.y+anchor.height,...vertical.map(b=>b.y+b.height))+gap},
  {side:"right",x:Math.max(anchor.x+anchor.width,...horizontal.map(b=>b.x+b.width))+gap,y},
  {side:"left",x:Math.min(anchor.x,...horizontal.map(b=>b.x))-gap-size.width,y},
 ].map(p=>({...p,width:size.width,height:size.height}));
 const fits=(p:Box)=>p.x>=left&&p.y>=top&&p.x+p.width<=right&&p.y+p.height<=bottom;
 const overlaps=(p:Box)=>avoid.reduce((sum,b)=>sum+area(p,b),area(p,anchor));
 return candidates.find(p=>fits(p)&&overlaps(p)===0)??candidates.map(p=>({...p,x:clamp(p.x,left,right-p.width),y:clamp(p.y,top,bottom-p.height)})).sort((a,b)=>overlaps(a)-overlaps(b))[0];
}

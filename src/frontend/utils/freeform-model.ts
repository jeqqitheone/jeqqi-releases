import type { Rect,Size,ResizeEdge,Guide } from "./dev-layout.ts";

// Canvas coordinates are independent world pixels; view coordinates pan/zoom their projection.
export interface CanvasView {x:number;y:number;zoom:number}
export interface CanvasPose extends Rect {
 scaleX:number;scaleY:number;layer:number;originX:number;originY:number;basisWidth:number;basisHeight:number;frameWidth:number;frameHeight:number;space:"canvas"|"template";
}
export const worldPoint=(p:{x:number;y:number},v:CanvasView)=>({x:(p.x-v.x)/v.zoom,y:(p.y-v.y)/v.zoom});
export const screenPoint=(p:{x:number;y:number},v:CanvasView)=>({x:p.x*v.zoom+v.x,y:p.y*v.zoom+v.y});
export const groupBounds=(boxes:Rect[]):Rect=>{
 const x=Math.min(...boxes.map(r=>r.x)),y=Math.min(...boxes.map(r=>r.y));
 return {x,y,width:Math.max(...boxes.map(r=>r.x+r.width))-x,height:Math.max(...boxes.map(r=>r.y+r.height))-y};
};
export function resizeCanvas(r:Rect,dx:number,dy:number,edge:ResizeEdge,aspect:boolean):Rect {
 const w=edge.includes("w"),e=edge.includes("e"),n=edge.includes("n"),s=edge.includes("s");
 const width=Math.max(1/64,r.width+(e?dx:w?-dx:0)),height=Math.max(1/64,r.height+(s?dy:n?-dy:0));
 const factor=Math.abs(width/r.width-1)>=Math.abs(height/r.height-1)?width/r.width:height/r.height;
 const result={width:aspect?r.width*factor:width,height:aspect?r.height*factor:height};
 return {...result,x:w?r.x+r.width-result.width:r.x,y:n?r.y+r.height-result.height:r.y};
}
export function snapCanvas(r:Rect,neighbors:Rect[],grid:boolean,neighborSnap:boolean):{rect:Rect;guides:Guide[]} {
 let rect={...r,x:grid?Math.round(r.x/8)*8:r.x,y:grid?Math.round(r.y/8)*8:r.y};const guides:Guide[]=[];
 for(const axis of ["x","y"] as const){const size=axis==="x"?"width":"height",candidates=neighbors.flatMap(other=>[other[axis],other[axis]+other[size]/2,other[axis]+other[size]].flatMap(value=>[0,rect[size]/2,rect[size]].map(offset=>({delta:value-rect[axis]-offset,value})))).filter(c=>neighborSnap&&Math.abs(c.delta)<=6).sort((a,b)=>Math.abs(a.delta)-Math.abs(b.delta));const best=candidates[0];rect={...rect,[axis]:rect[axis]+(best?.delta??0)};best&&guides.push({axis,value:best.value,kind:"edge"});}
 return {rect,guides};
}
export const fitCanvas=(r:Rect,view:Size):CanvasView=>{const zoom=Math.min((view.width-48)/Math.max(1,r.width),(view.height-48)/Math.max(1,r.height),1);return {zoom,x:(view.width-r.width*zoom)/2-r.x*zoom,y:(view.height-r.height*zoom)/2-r.y*zoom};};

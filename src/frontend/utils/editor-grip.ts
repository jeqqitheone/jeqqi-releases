import type {Rect} from './dev-layout.ts';

// Keep a selected region's move handle reachable without moving the region itself.
export function moveGrip(rect:Rect,viewport:{width:number;height:number}) {
 const x=Math.max(4,Math.min(viewport.width-28,rect.x+(rect.width<96?-32:14)));
 const y=Math.max(4,Math.min(viewport.height-20,rect.y-19));
 return {left:x-rect.x,top:y-rect.y};
}

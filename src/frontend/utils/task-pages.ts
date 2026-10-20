import { assertLocal } from "./local-records.ts";

// Task pages are viewport-sized steps through the existing ordered list.
export function taskPage(height:number,total:number,offset:number) {
 assertLocal([height,total,offset].every(n=>Number.isFinite(n)&&n>=0));
 const size=Math.max(1,height),pages=Math.max(1,Math.ceil(total/size));
 const page=offset>=Math.max(0,total-height)?pages-1:Math.min(pages-1,Math.floor(offset/size));
 return {page,pages};
}

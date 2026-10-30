import {blendSurface,foreground,type Colors} from "./personalization.ts";

// Rotate the accent hue while retaining its lightness and chroma, including monochrome palettes.
const hue=(color:string,degrees:number)=>{
 const rgb=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)/255),high=Math.max(...rgb),low=Math.min(...rgb),l=(high+low)/2,a=(high-low)/2;
 return "#"+[0,8,4].map(n=>{const k=(n+degrees/30)%12;return Math.round(255*(l-a*Math.max(-1,Math.min(k-3,9-k,1)))).toString(16).padStart(2,"0");}).join("");
};
export function calendarColors(panel:string,accent:string,gold:string,green:string) {
 const tones={major:gold,fasting:green,boundary:hue(accent,285),significant:hue(accent,220),informational:hue(accent,220)};
 return Object.fromEntries(Object.entries(tones).map(([role,tone])=>{const fill=blendSurface(panel,tone,.18);return [role,{fill,text:foreground(fill),ink:blendSurface(foreground(panel),tone,.5)}];})) as Record<keyof typeof tones,{fill:string;text:string;ink:string}>;
}
export const calendarColorVariables=(colors:Colors)=>Object.fromEntries(Object.entries(calendarColors(colors.panel,colors.accent,colors.warning,colors.success)).flatMap(([role,values])=>Object.entries(values).map(([part,value])=>[`--jeqqi-calendar-${role}-${part}`,value])));

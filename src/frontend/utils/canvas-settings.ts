import {assertLocal} from "./local-records.ts";
export const CANVAS_KEY="jeqqi.canvas.v1";
export interface CanvasSettings {version:1;courses:string[];auto:boolean;intervalMinutes:number;lastSyncAt:number|null;lastStatus:string|null}
export const canvasDefaults=():CanvasSettings=>({version:1,courses:[],auto:false,intervalMinutes:30,lastSyncAt:null,lastStatus:null});
export function validateCanvasSettings(value:unknown):asserts value is CanvasSettings {
 const p=value as CanvasSettings;assertLocal(p!==null&&typeof p==="object"&&p.version===1&&Array.isArray(p.courses)&&p.courses.every(id=>typeof id==="string"&&/^\d+$/.test(id))&&new Set(p.courses).size===p.courses.length&&typeof p.auto==="boolean"&&Number.isSafeInteger(p.intervalMinutes)&&p.intervalMinutes>=5&&p.intervalMinutes<=1440&&(p.lastSyncAt===null||Number.isFinite(p.lastSyncAt))&&(p.lastStatus===null||typeof p.lastStatus==="string"));
}
export function loadCanvasSettings():CanvasSettings {const p=JSON.parse(localStorage.getItem(CANVAS_KEY)??JSON.stringify(canvasDefaults()));validateCanvasSettings(p);return p;}
export function saveCanvasSettings(p:CanvasSettings){validateCanvasSettings(p);localStorage.setItem(CANVAS_KEY,JSON.stringify(p));window.dispatchEvent(new Event("jeqqi-canvas"));}

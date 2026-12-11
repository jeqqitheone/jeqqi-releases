import type {NotificationSound} from './cosmetic-catalog.ts';
import {loadPersonalization} from './personalization.ts';
// Short synthesized single-frequency cues contain no recorded speech or music.
const cues={Click:[1400,.055],Tap:[480,.095],Bell:[880,.32],Drop:[620,.18],Pulse:[260,.24],Knock:[160,.12]} as const;
export function notificationWave(name:Exclude<NotificationSound,'Default'>):Uint8Array {
 const [frequency,seconds]=cues[name],rate=16000,length=Math.ceil(seconds*rate),buffer=new ArrayBuffer(44+length*2),view=new DataView(buffer),text=(at:number,value:string)=>[...value].forEach((c,i)=>view.setUint8(at+i,c.charCodeAt(0)));
 text(0,'RIFF');view.setUint32(4,36+length*2,true);text(8,'WAVEfmt ');view.setUint32(16,16,true);view.setUint16(20,1,true);view.setUint16(22,1,true);view.setUint32(24,rate,true);view.setUint32(28,rate*2,true);view.setUint16(32,2,true);view.setUint16(34,16,true);text(36,'data');view.setUint32(40,length*2,true);
 for(let i=0;i<length;i++)view.setInt16(44+i*2,Math.round(Math.sin(2*Math.PI*frequency*i/rate)*Math.sin(Math.PI*i/length)*Math.exp(-5*i/length)*18000),true);
 return new Uint8Array(buffer);
}
export function notificationSoundUrl(name:NotificationSound):string|null {return name==='Default'?null:'data:audio/wav;base64,'+btoa(Array.from(notificationWave(name),v=>String.fromCharCode(v)).join(''));}
let preview:HTMLAudioElement|undefined;
export const stopNotificationPreview=()=>{preview?.pause();preview=undefined;};
export function previewNotificationSound(name:NotificationSound){preview?.pause();const url=notificationSoundUrl(name);preview=url===null?undefined:new Audio(url);preview&&(preview.volume=loadPersonalization().cosmetics?.volume??.25);return preview?.play()??Promise.resolve();}

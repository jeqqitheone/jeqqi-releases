export const isTauri=()=>false;
export async function invoke<T>(_command:string,_args?:unknown):Promise<T>{throw new Error('This operation is available only in the installed Windows application.');}
export async function listen<T>(_event:string,_handler:(event:T)=>void):Promise<()=>void>{throw new Error('Native Windows events are unavailable in the browser.');}
export const isPermissionGranted=async()=>globalThis.Notification?.permission==='granted';
export const requestPermission=async()=>{if(typeof Notification==='undefined')throw new Error('Browser notifications are unavailable.');return Notification.requestPermission();};
export function sendNotification(options:{title:string;body?:string}){new Notification(options.title,{body:options.body});}
export class Update {constructor(_metadata:unknown){throw new Error('Windows installer updates are unavailable in the browser.');}}

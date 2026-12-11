import {useEffect,useState} from 'react';
import type {ScheduleOption} from '../utils/schedule-options.ts';
import type {OptionReply} from '../workers/schedule-options.ts';
import type {AdaptiveStore} from '../utils/adaptive-types.ts';
import type {SchedulePreview} from '../utils/schedule-edits.ts';
import type {PrayerSettings} from '../utils/prayer-times.ts';
import type {IslamicCalendarPreferences} from '../utils/islamic-calendar.ts';
export interface RecommendationContext {prayer:PrayerSettings;calendar:IslamicCalendarPreferences}
export function useScheduleOptions(store:AdaptiveStore,preview:SchedulePreview|null,context?:RecommendationContext){
 const [state,setState]=useState<{options:ScheduleOption[];loading:boolean;error:string}>({options:[],loading:false,error:''}),configuration=JSON.stringify(context);
 useEffect(()=>{
  setState({options:[],loading:preview!==null&&context!==undefined,error:''});
  if(preview===null||context===undefined)return;
  let active=true,worker:Worker|undefined;
  const failed=(message:string)=>{active&&setState({options:[],loading:false,error:message});worker?.terminate();};
  const timer=setTimeout(()=>failed('Suggestions took too long. Choose another time or review a shorter date range. Nothing has been saved.'),15000);
  try{
   worker=new Worker(new URL('../workers/schedule-options.ts',import.meta.url),{type:'module'});
   worker.onmessage=(event:MessageEvent<OptionReply>)=>{clearTimeout(timer);active&&setState({...event.data,loading:false});worker?.terminate();};
   worker.onerror=()=>{clearTimeout(timer);failed('Time suggestions could not be checked. You can still edit the activity; Apply remains subject to full validation.');};
   worker.postMessage({store,preview,...context,now:Date.now()});
  }catch(error){clearTimeout(timer);failed(error instanceof Error?error.message:'Time suggestions are unavailable. Nothing has been saved.');}
  return()=>{active=false;clearTimeout(timer);worker?.terminate();};
 },[preview,store.preferences,store.events,store.records,configuration]);
 return state;
}

import {defaultActivityColor,activityInk} from '../utils/schedule-canvas.ts';
import type {Occurrence} from '../utils/adaptive-types.ts';
export const scheduleTemplates=[['breakfast','Breakfast','🍳','meal'],['lunch','Lunch','🥗','meal'],['dinner','Dinner','🍽','meal'],['gym','Gym','🏋','exercise'],['free','Free Period','🌿','free'],['tahajjud','Tahajjud','☪','worship'],['wind-down','Wind-down','🌙','personal'],['sleep','Sleep','🛏','sleep'],['custom','Custom Activity','＋','personal']] as const;
export function ScheduleTemplateChoices({onSelect}:{onSelect:(id:string)=>void}){
 return <details className="schedule-creation-templates" open><summary>Start with an activity</summary><div className="schedule-template-choices">{scheduleTemplates.map(([id,name,icon,category])=>{const color=defaultActivityColor({activity:id,category:category as Occurrence['category']});return <button type="button" key={id} aria-label={`Use ${name} template`} onClick={()=>onSelect(id)}><span aria-hidden="true" style={{background:color,color:activityInk(color)}}>{icon}</span>{name}</button>;})}</div><small>Existing routines open for editing. A template never creates a duplicate automatically.</small></details>;
}

import {noteAchievementAction} from '../utils/achievement-actions.ts';
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {Children,isValidElement,useEffect,useState,type ReactElement,type ReactNode} from 'react';

interface CategoryProps {id:string;label:string;children:ReactNode;layoutId?:string;className?:string}
export function SettingsCategory({children}:CategoryProps){return <>{children}</>;}

export function SettingsCategories({header,children}:{header:ReactNode;children:ReactNode}) {
 const categories=Children.toArray(children).filter(isValidElement) as ReactElement<CategoryProps>[];
 const [selected,setSelected]=useState(categories[0].props.id);
 useEffect(()=>{if(typeof document==='undefined'||document.addEventListener===undefined)return;const toggle=(event:Event)=>{const el=event.target;if(el instanceof HTMLDetailsElement&&el.open&&el.closest('.settings-workspace')){const panel=el.closest('[role=tabpanel]'),id=el.id||`${panel?.id??'settings'}:${[...(panel??document).querySelectorAll('details')].indexOf(el)}`;noteAchievementAction('accordion',id);}};document.addEventListener('toggle',toggle,true);return()=>document.removeEventListener('toggle',toggle,true);},[]);
 const keyboard=(event:React.KeyboardEvent<HTMLButtonElement>,index:number)=>{
  const positions:Record<string,number>={ArrowRight:(index+1)%categories.length,ArrowLeft:(index+categories.length-1)%categories.length,Home:0,End:categories.length-1};
  if(!Object.hasOwn(positions,event.key))return;
  event.preventDefault();const next=positions[event.key];setSelected(categories[next].props.id);
  event.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('[role="tab"]')[next].focus();
 };
 // TODO: human review of the category navigation and persistence guidance.
 return <><div data-layout-id={layoutEditingBuild ? "settingscategories-div-6c03b378" : undefined} className="settings-topbar" data-layout-transparent={layoutEditingBuild?"":undefined}>{header}<nav data-layout-id={layoutEditingBuild ? "settingscategories-nav-72d309dd" : undefined} className="settings-categories" aria-label="Settings categories" role="tablist">{categories.map(({props:{id,label}},i)=><button data-layout-id={layoutEditingBuild ? "settingscategories-button-33456790" : undefined} key={id} type="button" role="tab" id={`settings-tab-${id}`} aria-controls={`settings-panel-${id}`} aria-selected={selected===id} tabIndex={selected===id?0:-1} onKeyDown={event=>keyboard(event,i)} onClick={()=>setSelected(id)}>{label}</button>)}</nav></div>
 <p data-layout-id={layoutEditingBuild ? "settingscategories-p-bc22ab6b" : undefined} className="settings-save-guide">Changes apply immediately unless a Save or confirmation button is shown. Category changes keep unfinished edits.</p>
 <div className="settings-workspace" data-layout-id={layoutEditingBuild?"settings-page-settings-workspa-3069bc":undefined}>{categories.map(({props:{id,children,layoutId,className}})=><div data-layout-id={layoutEditingBuild ? layoutId??"settingscategories-div-46022aef" : undefined} key={id} className={`settings-category ${className??""}`} data-layout-transparent={layoutEditingBuild&&layoutId===undefined?"":undefined} data-layout-context={layoutEditingBuild&&layoutId===undefined?id:undefined} role="tabpanel" id={`settings-panel-${id}`} aria-labelledby={`settings-tab-${id}`} hidden={selected!==id} tabIndex={0}>{children}</div>)}</div></>;
}

export function SettingsCard({title,children,layoutId,className=""}:{title:string;children:ReactNode;layoutId?:string;className?:string}) {
 return <section data-layout-id={layoutEditingBuild ? layoutId??"settingscategories-section-013b5009" : undefined} className={`settings-card ${className}`} data-layout-context={layoutEditingBuild&&layoutId===undefined?title:undefined}><h2 data-layout-id={layoutEditingBuild ? "settingscategories-h2-8dc0de8d" : undefined}>{title}</h2>{children}</section>;
}

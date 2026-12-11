import { layoutEditingBuild } from "../utils/layout-tags.ts";
import {useEffect,useState,type ReactNode} from 'react';
import {DEFAULT_YAML} from '../hooks/useFocusMode.ts';
import {getPreferences,setPreferences} from '../utils/settings-api.ts';
import {getFocusModeConfig,setFocusModeConfig} from '../utils/passphrase.ts';
import {loadFocusYaml} from '../utils/focus-yaml.ts';
import {FOCUS_OPTIONS,updateFocusOptions} from '../utils/focus-options.ts';
import {UnsavedNavigation} from './UnsavedNavigation.tsx';

export function FocusModePreferences({layout}:{layout?:ReactNode}) {
 const [raw,setRaw]=useState(getFocusModeConfig()??DEFAULT_YAML),[patch,setPatch]=useState<Record<string,boolean>>({}),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{let active=true;void getPreferences().then(p=>active&&setRaw(p.focus_mode_config??getFocusModeConfig()??DEFAULT_YAML)).catch(()=>active&&setError('Could not load Focus Mode preferences.'));return()=>{active=false;};},[]);
 useEffect(()=>{const refresh=()=>setRaw(getFocusModeConfig()??DEFAULT_YAML);addEventListener("jeqqi-focus-config",refresh);return()=>removeEventListener("jeqqi-focus-config",refresh);},[]);
 const parsed=(()=>{try{return loadFocusYaml(raw) as {sections?:Record<string,unknown>};}catch{return null;}})();
 const valid=parsed!==null&&typeof parsed==='object'&&parsed.sections!==null&&typeof parsed.sections==='object'&&!Array.isArray(parsed.sections);
 const dirty=Object.entries(patch).some(([key,value])=>value!==(parsed?.sections?.[key]!==false));
 const save=async()=>{setBusy(true);try{const preferences=await getPreferences();const next=updateFocusOptions(preferences.focus_mode_config??raw,patch);await setPreferences({...preferences,focus_mode_config:next});setFocusModeConfig(next);setRaw(next);setPatch({});setError('');}finally{setBusy(false);}};
 // TODO: human review of the ordinary visibility controls and advanced-format notice.
 return <section data-layout-id={layoutEditingBuild ? "focusmodepreferences-section-536a7425" : undefined} className="settings-card focus-preferences"><h2 data-layout-id={layoutEditingBuild ? "focusmodepreferences-h2-7a1c6d45" : undefined}>Layout & Focus</h2>{layout}<p data-layout-id={layoutEditingBuild ? "focusmodepreferences-p-b1fabc33" : undefined}>Choose optional elements for the full-window timer.</p>
 <fieldset data-layout-id={layoutEditingBuild ? "focusmodepreferences-fieldset-2a34baa7" : undefined} disabled={!valid||busy}>{FOCUS_OPTIONS.map(([key,label])=><label data-layout-id={layoutEditingBuild ? "focusmodepreferences-label-3f52908e" : undefined} key={key}><input data-layout-id={layoutEditingBuild ? "focusmodepreferences-input-a8690823" : undefined} type="checkbox" aria-label={`Focus Mode: ${label}`} checked={patch[key]??parsed?.sections?.[key]!==false} onChange={event=>setPatch({...patch,[key]:event.target.checked})}/>{label}</label>)}</fieldset>
 <p data-layout-id={layoutEditingBuild ? "focusmodepreferences-p-dd088a39" : undefined} className="settings-detail">Saving updates visibility in the advanced YAML configuration and rewrites its formatting. Other configuration values are retained.</p>
 <button data-layout-id={layoutEditingBuild ? "focusmodepreferences-button-9545340c" : undefined} type="button" disabled={!valid||busy||!dirty} onClick={()=>void save().catch(()=>setError('Could not save Focus Mode preferences.'))}>Save Focus Mode preferences</button>
 <p data-layout-id={layoutEditingBuild ? "focusmodepreferences-p-92fedc2d" : undefined} role="status">{dirty?'Unsaved changes':''}</p>{(!valid||error)&&<p data-layout-id={layoutEditingBuild ? "focusmodepreferences-p-672418b0" : undefined} role="alert">{error||'This configuration needs the advanced YAML editor before visual changes can be saved.'}</p>}
 <UnsavedNavigation dirty={dirty} onSave={save} onDiscard={()=>setPatch({})}/></section>;
}

import {sameSettings} from "../utils/semantic-equality.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useState } from "react";
import { assertLocal } from "../utils/local-records.ts";
import type { PrayerSettings } from "../utils/prayer-times.ts";
import { UnsavedNavigation } from "./UnsavedNavigation.tsx";
export function ManualLocation({settings,onSelect}:{settings:PrayerSettings;onSelect:(patch:Partial<PrayerSettings>)=>void}) {
  const initial={location:settings.location,latitude:String(settings.latitude),longitude:String(settings.longitude),timezone:settings.timezone};
  const [draft,setDraft]=useState(initial),[error,setError]=useState(false),[saved,setSaved]=useState(initial);
  const dirty=!sameSettings(draft,saved);
  const commit=()=>{assertLocal(Object.values(draft).every(value=>value.trim().length>0));onSelect({...draft,latitude:Number(draft.latitude),longitude:Number(draft.longitude)});setSaved(draft);setError(false);};
  // TODO: human review of the retained specification labels and Latin manual-location diagnostic.
  return <details data-layout-id={layoutEditingBuild ? "manual-location-details-a00948" : undefined}><summary data-layout-id={layoutEditingBuild ? "manual-location-coordinates-8c5d7e" : undefined}>Coordinates</summary><form data-layout-id={layoutEditingBuild ? "manual-location-coordinates-form-c16dcc" : undefined} aria-label="Coordinates form" onSubmit={event=>{event.preventDefault();try{commit();}catch{setError(true);}}}>
    {(["location","latitude","longitude","timezone"] as const).map(key=><label key={key} data-layout-context={layoutEditingBuild ? key : undefined} data-layout-id={layoutEditingBuild ? "manual-location-label-3124eb" : undefined}>{({location:"Location",latitude:"Latitude",longitude:"Longitude",timezone:"Timezone"})[key]}<input aria-label={`Coordinates ${key}`} value={draft[key]} required type={["latitude","longitude"].includes(key)?"number":"text"} min={key==="latitude"?-90:key==="longitude"?-180:undefined} max={key==="latitude"?90:key==="longitude"?180:undefined} step="any" onWheel={event=>event.currentTarget.type==="number"&&event.currentTarget.blur()} onChange={event=>setDraft({...draft,[key]:event.currentTarget.value})} data-layout-id={layoutEditingBuild ? "manual-location-input-ec54d7" : undefined}/></label>)}
    <button type="submit" disabled={!dirty} data-layout-id={layoutEditingBuild ? "manual-location-save-7a80c9" : undefined}>Save</button><p role="status" data-layout-id={layoutEditingBuild ? "manual-location-p-df5d87" : undefined}>{dirty?"Unsaved changes":""}</p>{error&&<p role="alert" data-layout-id={layoutEditingBuild ? "manual-location-invalid-coordina-32b57a" : undefined}>Invalid coordinates or timezone. The saved location has not changed.</p>}
    <UnsavedNavigation dirty={dirty} onSave={commit} onDiscard={()=>setDraft(saved)}/>
  </form></details>;
}

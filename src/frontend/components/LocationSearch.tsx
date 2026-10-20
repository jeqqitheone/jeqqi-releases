import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect,useId,useRef,useState } from "react";
import { assertLocal } from "../utils/local-records.ts";
import type { PrayerSettings } from "../utils/prayer-times.ts";
export interface Place { id:number;name:string;admin1?:string;country:string;latitude:number;longitude:number;timezone:string }
const placeName=(place:Place)=>[place.name,place.admin1,place.country].filter(Boolean).join(", ");
export function LocationSearch({location,onSelect}:{location:string;onSelect:(value:Partial<PrayerSettings>)=>void}) {
  const [query,setQuery]=useState(location),[places,setPlaces]=useState<Place[]>([]),[index,setIndex]=useState(0),[status,setStatus]=useState("");
  const root=useRef<HTMLDivElement>(null),request=useRef(0),id=useId();
  const close=()=>{request.current++;setPlaces([]);setIndex(0);setStatus("");};
  useEffect(()=>{
    const outside=(event:Event)=>{if(root.current&&!root.current.contains(event.target as Node))close();};
    globalThis.document?.addEventListener?.("pointerdown",outside);return()=>{request.current++;globalThis.document?.removeEventListener?.("pointerdown",outside);};
  },[]);
  const select=(place:Place)=>{
    try {onSelect({location:placeName(place),latitude:place.latitude,longitude:place.longitude,timezone:place.timezone});setQuery(placeName(place));close();setStatus("Location updated");}
    catch {setStatus("Could not save the location. Check the configuration.");}
  };
  const search=async()=>{
    assertLocal(query.trim().length>0);const token=++request.current;setPlaces([]);setStatus("Searching...");
    try {
      const response=await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query.trim())}&count=10&language=en&format=json`);
      assertLocal(response.ok);const value=await response.json();assertLocal(value.results===undefined||Array.isArray(value.results));
      const found:Place[]=value.results??[];found.forEach(place=>assertLocal(Number.isInteger(place.id)&&typeof place.name==="string"&&typeof place.country==="string"&&typeof place.timezone==="string"&&Number.isFinite(place.latitude)&&Number.isFinite(place.longitude)));
      if(token!==request.current)return;
      setPlaces(found);setIndex(0);setStatus(found.length?"":"No locations found.");
    } catch {token===request.current&&setStatus("Location search failed. Try again.");}
  };
  // TODO: human review of specification labels and Latin search diagnostics.
  return <div ref={root} className="location-search" onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget as Node|null))close();}} data-layout-id={layoutEditingBuild ? "location-search-location-search-00d931" : undefined}>
    <form data-layout-id={layoutEditingBuild ? "location-search-search-location-a9c602" : undefined} aria-label="Search location form" onSubmit={event=>{event.preventDefault();void search();}}><label data-layout-id={layoutEditingBuild ? "location-search-search-location-32473e" : undefined}>Search location<input aria-label="Search location" role="combobox" aria-expanded={places.length>0} aria-controls={id} aria-activedescendant={places.length?`${id}-${index}`:undefined} autoComplete="off" value={query} required maxLength={200} onChange={event=>{close();setQuery(event.currentTarget.value);setStatus("");}} onKeyDown={event=>{
      if(event.key==="Escape"){event.preventDefault();close();return;}
      if(places.length===0)return;
      if(["ArrowDown","ArrowUp"].includes(event.key)){event.preventDefault();setIndex((index+(event.key==="ArrowDown"?1:-1)+places.length)%places.length);}
      if(event.key==="Enter"){event.preventDefault();select(places[index]);}
    }} data-layout-id={layoutEditingBuild ? "location-search-search-location-a4b646" : undefined}/></label><button type="submit" data-layout-id={layoutEditingBuild ? "location-search-search-0f361d" : undefined}>Search</button></form>
    {places.length>0&&<div id={id} role="listbox" data-layout-id={layoutEditingBuild ? "location-search-div-519960" : undefined}>{places.map((place,i)=><button id={`${id}-${i}`} type="button" role="option" aria-selected={index===i} key={place.id} onMouseDown={event=>event.preventDefault()} onClick={()=>select(place)} data-layout-id={layoutEditingBuild ? "location-search-button-def76e" : undefined}>{placeName(place)}</button>)}</div>}
    <p role="status" data-layout-id={layoutEditingBuild ? "location-search-p-4b8293" : undefined}>{status}</p>
  </div>;
}

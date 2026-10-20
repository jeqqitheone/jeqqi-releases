import { LayoutGraphic } from "./LayoutGraphic.tsx";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { prayerMutes,type PrayerSettings,type SalahName } from "../utils/prayer-times.ts";
import { toggleSalahMute } from "../utils/salah.ts";

export function PrayerMute({name,settings}:{name:SalahName;settings:PrayerSettings}) {
  const muted=prayerMutes(settings)[name],label=`${muted?"Unmute":"Mute"} ${name} athan`;
  // TODO: human review of the English per-prayer audio control labels.
  return <button type="button" className="prayer-mute" data-layout-context={layoutEditingBuild ? name : undefined} aria-label={label} title={label} aria-pressed={muted} onClick={()=>toggleSalahMute(name)} data-layout-id={layoutEditingBuild ? "prayer-mute-prayer-mute-79e578" : undefined}>
    <LayoutGraphic layoutId="prayer-mute-svg-279965"><svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" focusable="false" data-layout-id={layoutEditingBuild ? "prayer-mute-svg-279965" : undefined}>
      <path d="M3 9h4l5-4v14l-5-4H3z"/>
      <path d={muted?"m16 9 6 6m0-6-6 6":"M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"}/>
    </svg></LayoutGraphic>
  </button>;
}

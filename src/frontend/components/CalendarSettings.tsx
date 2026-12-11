import {SETTINGS_ANCESTRY} from "../utils/settings-ancestry.ts";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useState } from "react";
import { loadProductivity, saveProductivity } from "../utils/productivity.ts";
import { weekStartsOn, WEEK_STARTS, type WeekStart } from "../utils/calendar.ts";

export function CalendarSettings({onChange}:{onChange?:(start:WeekStart)=>void}) {
  const [start, setStart] = useState(() => weekStartsOn(loadProductivity()));
  // TODO: human review of specification-provided Calendar and Week starts on copy.
  return <div data-layout-source-parent={layoutEditingBuild?SETTINGS_ANCESTRY.timer:undefined} className="calendar-settings" data-layout-id={layoutEditingBuild ? "calendar-settin-calendar-setting-89a91a" : undefined}><strong data-layout-id={layoutEditingBuild ? "calendar-settin-calendar-fe5030" : undefined}>Calendar</strong><label className="settings-form-row" data-layout-id={layoutEditingBuild ? "calendar-settin-settings-form-ro-5c5a3a" : undefined}>Week starts on<select aria-label="Week starts on" value={start} onChange={event => {
    const next = weekStartsOn({ weekStartsOn: Number(event.target.value) as WeekStart });
    saveProductivity({ ...loadProductivity(), weekStartsOn: next });
    setStart(next);
    onChange?.(next);
  }} data-layout-id={layoutEditingBuild ? "calendar-settin-week-starts-on-0f9eed" : undefined}>{([1,0] as const).map(day => <option key={day} value={day}>{WEEK_STARTS[day]}</option>)}</select></label></div>;
}

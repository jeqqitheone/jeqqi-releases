import { useState } from "react";
import { loadProductivity, saveProductivity } from "../utils/productivity.ts";
import { weekStartsOn, WEEK_STARTS, type WeekStart } from "../utils/calendar.ts";

export function CalendarSettings({onChange}:{onChange?:(start:WeekStart)=>void}) {
  const [start, setStart] = useState(() => weekStartsOn(loadProductivity()));
  // TODO: human review of specification-provided Calendar and Week starts on copy.
  return <div className="calendar-settings"><strong>Calendar</strong><label className="settings-form-row">Week starts on<select aria-label="Week starts on" value={start} onChange={event => {
    const next = weekStartsOn({ weekStartsOn: Number(event.target.value) as WeekStart });
    saveProductivity({ ...loadProductivity(), weekStartsOn: next });
    setStart(next);
    onChange?.(next);
  }}>{([1,0] as const).map(day => <option key={day} value={day}>{WEEK_STARTS[day]}</option>)}</select></label></div>;
}

import { useEffect, useId, useRef, useState } from "react";
import { TASK_CATEGORIES } from "../utils/productivity.ts";
import { EFFORT_VALUES } from "../utils/task-effort.ts";
import { browserDefaults, DUE_STATES, DUE_LABELS, ESTIMATE_BANDS, SORT_OPTIONS, sortOption, type BrowserPreferences, type SortId } from "../utils/task-browser.ts";

type Filters = BrowserPreferences["filters"];
const SORT_SHORT: Record<SortId, string> = {
  newest: "Newest", oldest: "Oldest", "due-soon": "Due soonest", "due-late": "Due latest",
  "effort-high": "Effort high", "effort-low": "Effort low", "estimate-short": "Estimate short", "estimate-long": "Estimate long",
  "progress-most": "Estimate Progress ↓", "progress-least": "Estimate Progress ↑", "focus-most": "Focused Time ↓", "focus-least": "Focused Time ↑",
  "overdue-first": "Overdue first", "overdue-last": "Overdue last", "today-first": "Today first", "today-last": "Today last",
  "upcoming-first": "Upcoming first", "upcoming-last": "Upcoming last", "active-first": "Active first", "active-last": "Active last", az: "A–Z", za: "Z–A",
};
const toggle = <T,>(values: T[], item: T): T[] => values.includes(item) ? values.filter(value => value !== item) : [...values, item];
export function TaskBrowserControls({ preferences, warning, onChange }: { preferences: BrowserPreferences; warning: string | null; onChange: (preferences: BrowserPreferences) => void }) {
  const [open, setOpen] = useState<"filter" | "sort" | null>(null);
  const helpId = useId();
  const popup = useRef<HTMLDivElement>(null);
  const filterButton = useRef<HTMLButtonElement>(null);
  const sortButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { popup.current?.focus(); }, [open]);
  const close = () => { (open === "filter" ? filterButton : sortButton).current?.focus(); setOpen(null); };
  const f = preferences.filters;
  const filters = (patch: Partial<Filters>) => onChange({ ...preferences, filters: { ...f, ...patch } });
  const sort = (rules: SortId[]) => onChange({ ...preferences, sort: rules });
  const move = (index: number, delta: number) => {
    const next = [...preferences.sort];
    [next[index], next[index + delta]] = [next[index + delta], next[index]];
    sort(next);
  };
  const dimensions = preferences.sort.map(rule => sortOption(rule).dimension);
  const chips: Array<{ label: string; clear: () => void }> = [
    ...f.categories.map(category => ({ label: category, clear: () => filters({ categories: f.categories.filter(value => value !== category) }) })),
    ...f.dueStates.map(state => ({ label: DUE_LABELS[state], clear: () => filters({ dueStates: f.dueStates.filter(value => value !== state) }) })),
    ...(f.effortMin === 1 && f.effortMax === 10 ? [] : [{ label: `Effort ${f.effortMin}–${f.effortMax}`, clear: () => filters({ effortMin: 1, effortMax: 10 }) }]),
    ...(f.estimate === "all" ? [] : [{ label: ESTIMATE_BANDS[f.estimate], clear: () => filters({ estimate: "all" }) }]),
    ...(f.completion.length === 1 && f.completion[0] === "open" ? [] : [{ label: f.completion.join(" + ") || "No completion states", clear: () => filters({ completion: ["open"] }) }]),
    ...(f.active === "all" ? [] : [{ label: f.active === "active" ? "Active" : "Not active", clear: () => filters({ active: "all" }) }]),
  ];
  return <div className="task-browser-controls">
    <div className="task-browser-buttons">
      <button ref={filterButton} type="button" className="quick-adjust" aria-label="Filter" aria-expanded={open === "filter"} onClick={() => setOpen(open === "filter" ? null : "filter")}>Filter{chips.length > 0 ? ` (${chips.length})` : ""}</button>
      <button ref={sortButton} type="button" className="quick-adjust" aria-label="Sort" aria-expanded={open === "sort"} onClick={() => setOpen(open === "sort" ? null : "sort")}>Sort ({preferences.sort.length})</button>
    </div>
    <div className="task-browser-summary" aria-label="Current task browser options">
      {chips.map(chip => <button type="button" key={chip.label} onClick={chip.clear} aria-label={`Remove filter ${chip.label}`}>{chip.label} ×</button>)}
      <div className="task-sort-summary" title={preferences.sort.map((rule, index) => `${index + 1}. ${sortOption(rule).label}`).join(" → ") || "Newest first"}>
        {preferences.sort.map((rule, index) => <span key={rule}>{index > 0 ? "→ " : ""}{SORT_SHORT[rule]}</span>)}
        {preferences.sort.length === 0 && <span>Newest</span>}
      </div>
    </div>
    {warning && <p role="status">{warning}</p>}
    {open !== null && <div ref={popup} className="task-browser-popover" role="dialog" tabIndex={-1} aria-label={open === "filter" ? "Task filters" : "Task sorting"} onKeyDown={event => event.key === "Escape" && close()}>
      <div className="task-browser-popup-heading"><span className="task-browser-popup-title"><strong>{open === "filter" ? "Filter tasks" : "Sort tasks"}</strong>{open === "sort" && <span className="task-sort-help"><button type="button" aria-label="About task sorting" aria-describedby={helpId}>ⓘ</button><span role="tooltip" id={helpId}>Rules apply from 1 to 3. Missing values sort last.</span></span>}</span><button type="button" className="quick-adjust" onClick={close}>Close</button></div>
      {open === "filter" ? <>
        <p>OR within each group; AND between groups. No category or due selections means all.</p>
        <fieldset><legend>Category</legend>{TASK_CATEGORIES.map(category => <label key={category}><input type="checkbox" aria-label={`Category ${category}`} checked={f.categories.includes(category)} onChange={() => filters({ categories: toggle(f.categories, category) })} />{category}</label>)}</fieldset>
        <label>Project<select aria-label="Project" disabled><option>Not available</option></select></label><p>Tasks currently have categories, not projects.</p>
        <fieldset><legend>Due state</legend>{DUE_STATES.map(state => <label key={state}><input type="checkbox" aria-label={`Due state ${DUE_LABELS[state]}`} checked={f.dueStates.includes(state)} onChange={() => filters({ dueStates: toggle(f.dueStates, state) })} />{DUE_LABELS[state]}</label>)}</fieldset>
        <fieldset><legend>Expected Effort</legend><label>From<select aria-label="Minimum Expected Effort" value={f.effortMin} onChange={event => filters({ effortMin: Number(event.target.value) as Filters["effortMin"] })}>{EFFORT_VALUES.map(value => <option key={value} value={value} disabled={value > f.effortMax}>{value}</option>)}</select></label><label>To<select aria-label="Maximum Expected Effort" value={f.effortMax} onChange={event => filters({ effortMax: Number(event.target.value) as Filters["effortMax"] })}>{EFFORT_VALUES.map(value => <option key={value} value={value} disabled={value < f.effortMin}>{value}</option>)}</select></label></fieldset>
        <label>Estimate<select aria-label="Estimate filter" value={f.estimate} onChange={event => filters({ estimate: event.target.value as Filters["estimate"] })}>{Object.entries(ESTIMATE_BANDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <fieldset><legend>Completion</legend>{(["open", "completed"] as const).map(state => <label key={state}><input type="checkbox" aria-label={`Completion ${state}`} checked={f.completion.includes(state)} onChange={() => filters({ completion: toggle(f.completion, state) })} />{state === "open" ? "Open" : "Completed"}</label>)}</fieldset>
        <label>Active task<select aria-label="Active task filter" value={f.active} onChange={event => filters({ active: event.target.value as Filters["active"] })}><option value="all">All</option><option value="active">Active</option><option value="inactive">Not active</option></select></label>
        <button type="button" className="quick-adjust" onClick={() => filters(browserDefaults().filters)}>Clear filters</button>
      </> : <>
        {preferences.sort.map((rule, index) => <div className="task-sort-rule" key={sortOption(rule).dimension}>
          <label>{index + 1}.<select aria-label={`Sort rule ${index + 1}`} value={rule} onChange={event => sort(preferences.sort.map((value, i) => i === index ? event.target.value as SortId : value))}>{SORT_OPTIONS.map(option => <option key={option.id} value={option.id} disabled={option.dimension !== sortOption(rule).dimension && dimensions.includes(option.dimension)}>{option.label}</option>)}</select></label>
          <button type="button" aria-label={`Move sort rule ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
          <button type="button" aria-label={`Move sort rule ${index + 1} down`} disabled={index === preferences.sort.length - 1} onClick={() => move(index, 1)}>↓</button>
          <button type="button" aria-label={`Reverse sort rule ${index + 1}`} onClick={() => sort(preferences.sort.map((value, i) => i === index ? sortOption(rule).reverse : value))}>↕</button>
          <button type="button" aria-label={`Remove sort rule ${index + 1}`} onClick={() => sort(preferences.sort.filter((_, i) => i !== index))}>×</button>
        </div>)}
        <button type="button" className="quick-adjust" disabled={preferences.sort.length >= 3} onClick={() => sort([...preferences.sort, SORT_OPTIONS.find(option => !dimensions.includes(option.dimension))!.id])}>Add sort rule</button>
        <button type="button" className="quick-adjust" onClick={() => sort(browserDefaults().sort)}>Reset sort</button>
      </>}
    </div>}
  </div>;
}

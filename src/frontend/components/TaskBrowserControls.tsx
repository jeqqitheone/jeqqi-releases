import { TaskOrderHistory } from "./TaskOrderHistory.tsx";
import { layoutEditingBuild } from "../utils/layout-tags.ts";
import { useEffect, useRef, useState } from "react";
import { InfoHelp } from "./WalletResetHelp.tsx";
import { TASK_CATEGORIES } from "../utils/productivity.ts";
import { EFFORT_VALUES } from "../utils/task-effort.ts";
import { browserDefaults, DUE_STATES, DUE_LABELS, ESTIMATE_BANDS, SORT_OPTIONS, sortOption, type BrowserPreferences, type SortId } from "../utils/task-browser.ts";

type Filters = BrowserPreferences["filters"];
const SORT_SHORT: Record<SortId, string> = {
  manual: "Manual",
  newest: "Newest", oldest: "Oldest", "due-soon": "Due soonest", "due-late": "Due latest",
  "effort-high": "Effort high", "effort-low": "Effort low", "estimate-short": "Estimate short", "estimate-long": "Estimate long",
  "progress-most": "Estimate Progress ↓", "progress-least": "Estimate Progress ↑", "focus-most": "Focused Time ↓", "focus-least": "Focused Time ↑",
  "overdue-first": "Overdue first", "overdue-last": "Overdue last", "today-first": "Today first", "today-last": "Today last",
  "upcoming-first": "Upcoming first", "upcoming-last": "Upcoming last", "active-first": "Active first", "active-last": "Active last", az: "A–Z", za: "Z–A",
};
const toggle = <T,>(values: T[], item: T): T[] => values.includes(item) ? values.filter(value => value !== item) : [...values, item];
export function TaskBrowserControls({ preferences, warning, onChange, onRestoreOrder }: { preferences: BrowserPreferences; warning: string | null; onChange: (preferences: BrowserPreferences) => void; onRestoreOrder?:(index:number)=>void }) {
  const [open, setOpen] = useState<"filter" | "sort" | null>(null);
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
  return <div className="task-browser-controls" data-layout-id={layoutEditingBuild ? "task-browser-co-task-browser-con-07c691" : undefined}>
    {/* TODO: human review of Latin manual-order explanation. */}
    <p className="task-order-explanation" data-layout-id={layoutEditingBuild ? "task-browser-co-task-order-expla-e615b7" : undefined}>Reorder within each group; switches to Manual.</p>
    <div className="task-browser-buttons" data-layout-id={layoutEditingBuild ? "task-browser-co-task-browser-but-b5c904" : undefined}>
      <button ref={filterButton} type="button" className="quick-adjust" aria-label="Filter" aria-expanded={open === "filter"} onClick={() => setOpen(open === "filter" ? null : "filter")} data-layout-id={layoutEditingBuild ? "task-browser-co-filter-fe3963" : undefined}>Filter{chips.length > 0 ? ` (${chips.length})` : ""}</button>
      <button ref={sortButton} type="button" className="quick-adjust" aria-label="Sort" aria-expanded={open === "sort"} onClick={() => setOpen(open === "sort" ? null : "sort")} data-layout-id={layoutEditingBuild ? "task-browser-co-sort-8d152e" : undefined}>Sort ({preferences.sort.length})</button>
    </div>
    <div className="task-browser-summary" aria-label="Current task browser options" data-layout-id={layoutEditingBuild ? "task-browser-co-current-task-bro-f47de4" : undefined}>
      {chips.map(chip => <button type="button" key={chip.label} onClick={chip.clear} aria-label={`Remove filter ${chip.label}`} data-layout-id={layoutEditingBuild ? "task-browser-co-779656" : undefined}>{chip.label} ×</button>)}
      <div className="task-sort-summary" title={preferences.sort.map((rule, index) => `${index + 1}. ${sortOption(rule).label}`).join(" → ") || "Newest first"} data-layout-id={layoutEditingBuild ? "task-browser-co-task-sort-summar-0e8b6e" : undefined}>
        {preferences.sort.map((rule, index) => <span key={rule} data-layout-id={layoutEditingBuild ? "task-browser-co-span-a11ee0" : undefined}>{index > 0 ? "→ " : ""}{SORT_SHORT[rule]}</span>)}
        {preferences.sort.length === 0 && <span data-layout-id={layoutEditingBuild ? "task-browser-co-newest-7f25cc" : undefined}>Newest</span>}
      </div>
    </div>
    {warning && <p role="status" data-layout-id={layoutEditingBuild ? "task-browser-co-p-a095b4" : undefined}>{warning}</p>}
    {open !== null && <div ref={popup} className="task-browser-popover" role="dialog" tabIndex={-1} aria-label={open === "filter" ? "Task filters" : "Task sorting"} onKeyDown={event => event.key === "Escape" && close()} data-layout-id={layoutEditingBuild ? "task-browser-co-task-browser-pop-1d818f" : undefined}>
      <div className="task-browser-popup-heading" data-layout-id={layoutEditingBuild ? "task-browser-co-task-browser-pop-d21b29" : undefined}><span className="task-browser-popup-title" data-layout-id={layoutEditingBuild ? "task-browser-co-task-browser-pop-55c786" : undefined}><strong data-layout-id={layoutEditingBuild ? "task-browser-co-strong-8253b4" : undefined}>{open === "filter" ? "Filter tasks" : "Sort tasks"}</strong>{open === "sort" && <InfoHelp className="task-sort-help" label="About task sorting" text="Rules apply from 1 to 3. Missing values sort last."  layoutId={layoutEditingBuild ? "task-browser-co-task-sort-help-7f19f5" : undefined}/>}</span><button type="button" className="quick-adjust" onClick={close} data-layout-id={layoutEditingBuild ? "task-browser-co-quick-adjust-e76cbb" : undefined}>Close</button></div>
      {open === "filter" ? <>
        <p data-layout-id={layoutEditingBuild ? "task-browser-co-or-within-each-g-b4d9de" : undefined}>OR within each group; AND between groups. No category or due selections means all.</p>
        <fieldset data-layout-id={layoutEditingBuild ? "task-browser-co-fieldset-abf672" : undefined}><legend data-layout-id={layoutEditingBuild ? "task-browser-co-category-9b9d21" : undefined}>Category</legend>{TASK_CATEGORIES.map(category => <label key={category} data-layout-context={layoutEditingBuild ? category : undefined} data-layout-id={layoutEditingBuild ? "task-browser-co-label-b00365" : undefined}><input type="checkbox" aria-label={`Category ${category}`} checked={f.categories.includes(category)} onChange={() => filters({ categories: toggle(f.categories, category) })}  data-layout-id={layoutEditingBuild ? "task-browser-co-input-22b24f" : undefined}/>{category}</label>)}</fieldset>
        <label data-layout-id={layoutEditingBuild ? "task-browser-co-project-f96ad7" : undefined}>Project<select aria-label="Project" disabled data-layout-id={layoutEditingBuild ? "task-browser-co-project-e6744e" : undefined}><option>Not available</option></select></label><p data-layout-id={layoutEditingBuild ? "task-browser-co-tasks-currently-03d5d9" : undefined}>Tasks currently have categories, not projects.</p>
        <fieldset data-layout-id={layoutEditingBuild ? "task-browser-co-fieldset-ad7be9" : undefined}><legend data-layout-id={layoutEditingBuild ? "task-browser-co-due-state-774aaf" : undefined}>Due state</legend>{DUE_STATES.map(state => <label key={state} data-layout-context={layoutEditingBuild ? state : undefined} data-layout-id={layoutEditingBuild ? "task-browser-co-label-1cbfb9" : undefined}><input type="checkbox" aria-label={`Due state ${DUE_LABELS[state]}`} checked={f.dueStates.includes(state)} onChange={() => filters({ dueStates: toggle(f.dueStates, state) })}  data-layout-id={layoutEditingBuild ? "task-browser-co-input-414ad5" : undefined}/>{DUE_LABELS[state]}</label>)}</fieldset>
        <fieldset data-layout-id={layoutEditingBuild ? "task-browser-co-fieldset-0586d9" : undefined}><legend data-layout-id={layoutEditingBuild ? "task-browser-co-expected-effort-f29d6b" : undefined}>Expected Effort</legend><label data-layout-id={layoutEditingBuild ? "task-browser-co-from-23ca75" : undefined}>From<select aria-label="Minimum Expected Effort" value={f.effortMin} onChange={event => filters({ effortMin: Number(event.target.value) as Filters["effortMin"] })} data-layout-id={layoutEditingBuild ? "task-browser-co-minimum-expected-591bd4" : undefined}>{EFFORT_VALUES.map(value => <option key={value} value={value} disabled={value > f.effortMax}>{value}</option>)}</select></label><label data-layout-id={layoutEditingBuild ? "task-browser-co-to-e9596f" : undefined}>To<select aria-label="Maximum Expected Effort" value={f.effortMax} onChange={event => filters({ effortMax: Number(event.target.value) as Filters["effortMax"] })} data-layout-id={layoutEditingBuild ? "task-browser-co-maximum-expected-393391" : undefined}>{EFFORT_VALUES.map(value => <option key={value} value={value} disabled={value < f.effortMin}>{value}</option>)}</select></label></fieldset>
        <label data-layout-id={layoutEditingBuild ? "task-browser-co-estimate-9ad27e" : undefined}>Estimate<select aria-label="Estimate filter" value={f.estimate} onChange={event => filters({ estimate: event.target.value as Filters["estimate"] })} data-layout-id={layoutEditingBuild ? "task-browser-co-estimate-filter-379761" : undefined}>{Object.entries(ESTIMATE_BANDS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <fieldset data-layout-id={layoutEditingBuild ? "task-browser-co-fieldset-babeea" : undefined}><legend data-layout-id={layoutEditingBuild ? "task-browser-co-completion-05d8c2" : undefined}>Completion</legend>{(["open", "completed"] as const).map(state => <label key={state} data-layout-context={layoutEditingBuild ? state : undefined} data-layout-id={layoutEditingBuild ? "task-browser-co-label-066f99" : undefined}><input type="checkbox" aria-label={`Completion ${state}`} checked={f.completion.includes(state)} onChange={() => filters({ completion: toggle(f.completion, state) })}  data-layout-id={layoutEditingBuild ? "task-browser-co-input-42f146" : undefined}/>{state === "open" ? "Open" : "Completed"}</label>)}</fieldset>
        <label data-layout-id={layoutEditingBuild ? "task-browser-co-active-task-dfc8dd" : undefined}>Active task<select aria-label="Active task filter" value={f.active} onChange={event => filters({ active: event.target.value as Filters["active"] })} data-layout-id={layoutEditingBuild ? "task-browser-co-active-task-filt-635a47" : undefined}><option value="all">All</option><option value="active">Active</option><option value="inactive">Not active</option></select></label>
        <button type="button" className="quick-adjust" onClick={() => filters(browserDefaults().filters)} data-layout-id={layoutEditingBuild ? "task-browser-co-quick-adjust-2aaf10" : undefined}>Clear filters</button>
      </> : <>
        {preferences.sort.map((rule, index) => <div className="task-sort-rule" key={sortOption(rule).dimension} data-layout-context={layoutEditingBuild ? sortOption(rule).dimension : undefined} data-layout-id={layoutEditingBuild ? "task-browser-co-task-sort-rule-c1026d" : undefined}>
          <label data-layout-id={layoutEditingBuild ? "task-browser-co-147e5d" : undefined}>{index + 1}.<select aria-label={`Sort rule ${index + 1}`} value={rule} onChange={event => sort(event.target.value === "manual" ? ["manual"] : preferences.sort.map((value, i) => i === index ? event.target.value as SortId : value))} data-layout-id={layoutEditingBuild ? "task-browser-co-select-1afc83" : undefined}>{SORT_OPTIONS.map(option => <option key={option.id} value={option.id} disabled={option.dimension !== sortOption(rule).dimension && dimensions.includes(option.dimension)}>{option.label}</option>)}</select></label>
          <button type="button" aria-label={`Move sort rule ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)} data-layout-id={layoutEditingBuild ? "task-browser-co-c7ccc7" : undefined}>↑</button>
          <button type="button" aria-label={`Move sort rule ${index + 1} down`} disabled={index === preferences.sort.length - 1} onClick={() => move(index, 1)} data-layout-id={layoutEditingBuild ? "task-browser-co-871622" : undefined}>↓</button>
          <button type="button" aria-label={`Reverse sort rule ${index + 1}`} disabled={rule === "manual"} onClick={() => sort(preferences.sort.map((value, i) => i === index ? sortOption(rule).reverse : value))} data-layout-id={layoutEditingBuild ? "task-browser-co-2078c1" : undefined}>↕</button>
          <button type="button" aria-label={`Remove sort rule ${index + 1}`} onClick={() => sort(preferences.sort.filter((_, i) => i !== index))} data-layout-id={layoutEditingBuild ? "task-browser-co-d86499" : undefined}>×</button>
        </div>)}
        <button type="button" className="quick-adjust" disabled={preferences.sort.length >= 3 || preferences.sort.includes("manual")} onClick={() => sort([...preferences.sort, SORT_OPTIONS.find(option => !dimensions.includes(option.dimension))!.id])} data-layout-id={layoutEditingBuild ? "task-browser-co-quick-adjust-0852cb" : undefined}>Add sort rule</button>
        <button type="button" className="quick-adjust" onClick={() => sort(browserDefaults().sort)} data-layout-id={layoutEditingBuild ? "task-browser-co-quick-adjust-033195" : undefined}>Reset sort</button><TaskOrderHistory preferences={preferences} onRestore={onRestoreOrder}/>
      </>}
    </div>}
  </div>;
}

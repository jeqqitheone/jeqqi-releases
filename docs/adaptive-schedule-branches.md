# Adaptive Schedule branch audit

Every explicit if statement in the new schedule implementation is listed below, as required by AGENTS.md. Existing timer, wallet, Salah, reward and controller state-machine conditions were not rewritten. Invalid inputs fail validation; notification transport failures have a local resolution through an unconfirmed-delivery audit. No hidden repair path is added.

106 explicit if statements. The planner is a bounded deterministic candidate solver, not a new Work state machine. Conditional UI expressions and pure filter predicates are not counted as if statements.

| Source location | Condition | Purpose |
| --- | --- | --- |
| src/frontend/utils/adaptive-plan.ts:15 | `e.from>cursor` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:16 | `cursor<through` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:43 | `prayer.enabled` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:46 | `times.length===0` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:47 | `times.length>1` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:57 | `fast.review` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:58 | `sleep.tahajjud` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:59 | `fast.planned` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:63 | `!p.fasting.coordinateWake&&need>sleep.wakeBeforeFajr` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:66 | `sleep.enabled` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:71 | `remaining<45&#124;&#124;available<45` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:75 | `wind>0` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:79 | `remaining>0&&sleep.split` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:80 | `remaining>0` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:86 | `overlaps(hard[i],other)&&dates.includes(hard[i].date)` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:99 | `earliest!==undefined&&latest!==undefined&&start>=earliest&&start<=latest&&![...occupied(),...context,...group].some(other=>overlaps(e,other))` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:99 | `extension!==null` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:101 | `extension===null` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:108 | `resolved.has(a.id)` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:110 | `a.mode==='relative'&&anchor===undefined` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:114 | `earliest===undefined&#124;&#124;latest===undefined` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:123 | `start>=earliest&&start<=latest&&!occupied().some(other=>overlaps(e,other))` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-plan.ts:128 | `candidates.length` | Place valid candidates, preserve protected obligations and report infeasibility. |
| src/frontend/utils/adaptive-store.ts:14 | `value!==null&&typeof value==='object'` | Validate exact persisted schemas before writes; reject unsupported or stale state. |
| src/frontend/utils/adaptive-store.ts:41 | `p.rules!==undefined` | Validate exact persisted schemas before writes; reject unsupported or stale state. |
| src/frontend/utils/adaptive-store.ts:45 | `r.value!==undefined` | Validate exact persisted schemas before writes; reject unsupported or stale state. |
| src/frontend/utils/adaptive-store.ts:50 | `a!==null` | Validate exact persisted schemas before writes; reject unsupported or stale state. |
| src/frontend/utils/adaptive-actions.ts:11 | `dates.has(e.date)&&records[e.id]?.state==='planned'&&e.start>=now` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:16 | `!s.preferences.enabled` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:20 | `['done','skipped','missed'].includes(r.state)` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:21 | `r.state==='active'` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:22 | `salah&&r.heldAt===null` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:23 | `!salah&&r.heldAt!==null` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:27 | `now>=e.through&#124;&#124;stale` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:28 | `salah&#124;&#124;r.state==='active'` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:31 | `stage===null&#124;&#124;r.notified.includes(stage)` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:34 | `e.notifications` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:42 | `e.dependsOn!==null&&affected.has(e.dependsOn)&&!affected.has(e.id)` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:44 | `record.state!=='planned'&#124;&#124;now>=event.through` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:45 | `record.extension>0&&!exception` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:46 | `exception&&reason.trim().length<5` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:47 | `exception&&s.audit.some(a=>a.event===id&&a.action==='deadline-exception')` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:48 | `event.attention?.postpone===false` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:49 | `record.extension+minutes>(event.attention?.maximum??s.preferences.hybrid.maximumExtension)` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:50 | `event.source==='salah'&#124;&#124;['suhur','iftar','tahajjud'].includes(event.activity)` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:52 | `e.start>e.latest` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-actions.ts:53 | `e.from<other.through&&other.from<e.through&&!(e.shared!==null&&e.shared===other.shared)` | Enforce occurrence lifecycle, once-only delivery, bounded extensions and Salah priority. |
| src/frontend/utils/adaptive-runtime.ts:19 | `!s.preferences.enabled` | Keep disabled schedules inactive and audit unconfirmed notification delivery. |
| src/frontend/utils/adaptive-runtime.ts:27 | `!permitted` | Keep disabled schedules inactive and audit unconfirmed notification delivery. |
| src/frontend/utils/adaptive-runtime.ts:28 | `isTauri()` | Keep disabled schedules inactive and audit unconfirmed notification delivery. |
| src/frontend/components/AdaptivePrompt.tsx:18 | `busy&#124;&#124;disposed&#124;&#124;stopped` | Gate explicit actions on current saved tracking/Salah state; stop a failed runtime visibly. |
| src/frontend/components/AdaptivePrompt.tsx:23 | `pending!==null&&state.mode==='tracking_paused'&&loadSalah().active===null` | Gate explicit actions on current saved tracking/Salah state; stop a failed runtime visibly. |
| src/frontend/components/AdaptivePrompt.tsx:24 | `store===null&#124;&#124;!store.preferences.enabled` | Gate explicit actions on current saved tracking/Salah state; stop a failed runtime visibly. |
| src/frontend/components/AdaptivePrompt.tsx:27 | `event===undefined&#124;&#124;salah` | Gate explicit actions on current saved tracking/Salah state; stop a failed runtime visibly. |
| src/frontend/components/AdaptivePrompt.tsx:30 | `event.enforcement==='notify'` | Gate explicit actions on current saved tracking/Salah state; stop a failed runtime visibly. |
| src/frontend/components/AdaptivePrompt.tsx:31 | `needsPause&&onPauseTracking!==undefined` | Gate explicit actions on current saved tracking/Salah state; stop a failed runtime visibly. |
| src/frontend/components/AdaptiveSchedule.tsx:76 | `validation` | Keep drafts, reports and invalid-input errors distinct; reject stale configuration edits. |
| src/frontend/components/AdaptiveSchedule.tsx:78 | `comparison!=='configured'` | Keep drafts, reports and invalid-input errors distinct; reject stale configuration edits. |
| src/frontend/components/AdaptiveSchedule.tsx:83 | `invalid` | Keep drafts, reports and invalid-input errors distinct; reject stale configuration edits. |
| src/frontend/components/AdaptiveSchedule.tsx:83 | `!sameSettings(latest.preferences,saved)` | Keep drafts, reports and invalid-input errors distinct; reject stale configuration edits. |
| src/frontend/components/AdaptiveSchedule.tsx:84 | `dirty` | Keep drafts, reports and invalid-input errors distinct; reject stale configuration edits. |
| src/frontend/components/AdaptiveSchedule.tsx:88 | `day` | Keep drafts, reports and invalid-input errors distinct; reject stale configuration edits. |
| src/frontend/utils/schedule-edits.ts:21 | `a` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:34 | `resize` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:50 | `specialActivity(key)` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:52 | `key==='tahajjud'` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:53 | `key==='sleep'` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:53 | `post` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:54 | `key==='wind-down'` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:54 | `sleepEvent&&!a.automatic` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:59 | `edit.isNew` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:60 | `original&&original.date!==edit.date` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:61 | `edit.scope==='occurrence'` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:72 | `days>366` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:77 | `edit.operation!=='remove'&&target===undefined` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:78 | `edit.operation!=='remove'&&target&&target.start<now` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-edits.ts:86 | `edit.operation==='save'&&edit.rule.mode==='flexible'&&!edit.rule.automatic&&actual&&localParts(actual.start,prayer.timezone).time!==edit.rule.time` | Reject stale or protected edits; preview engine results before an explicit confirmed save. |
| src/frontend/utils/schedule-canvas.ts:22 | `group.length&&ends.every(end=>end<=block.top)` | Allocate non-overlapping visual lanes to intersecting events. |
| src/frontend/components/ScheduleCalendar.tsx:16 | `sc&&view!=='Month'` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleCalendar.tsx:19 | `reviewing&#124;&#124;e.button!==0&#124;&#124;event.start<now&#124;&#124;event.activity==='iftar'` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleCalendar.tsx:20 | `g===null&#124;&#124;g.pointer!==e.pointerId` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleCalendar.tsx:20 | `!g.moved` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleCalendar.tsx:21 | `g?.moved` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleCalendar.tsx:23 | `view==='Month'` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleCalendar.tsx:29 | `reviewing&#124;&#124;(e.target as Element).closest('.schedule-block')` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleCalendar.tsx:34 | `suppress.current&&event.detail!==0` | Track one pointer gesture and show the selected calendar view; protect elapsed events and Iftar. |
| src/frontend/components/ScheduleDuration.tsx:5 | `input.current!==document.activeElement` | Keep focused text editable and normalize only valid duration input. |
| src/frontend/components/ScheduleTemplates.tsx:16 | `['sleep','tahajjud','wind-down'].includes(id)` | Keep the optional schedule configuration explicit. |
| src/frontend/components/ScheduleTemplates.tsx:16 | `bulk&&selected[id]` | Keep the optional schedule configuration explicit. |
| src/frontend/components/ScheduleTemplates.tsx:17 | `!a&&id==='gym'&&selected[id]` | Keep the optional schedule configuration explicit. |
| src/frontend/components/ScheduleTemplates.tsx:17 | `a` | Keep the optional schedule configuration explicit. |
| src/frontend/components/VisualSchedule.tsx:39 | `main` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:42 | `!store` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:43 | `!store` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:43 | `!preview` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:44 | `!store` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:44 | `JSON.stringify(latest.preferences)!==expected` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:45 | `!store&#124;&#124;!plan` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:45 | `event` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:45 | `a` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:45 | `key==='gym'` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/VisualSchedule.tsx:46 | `view==='Month'` | Keep local load errors visible, preserve dashboard ownership and reject stale preference edits. |
| src/frontend/components/ScheduleClock.tsx:5 | `input.current!==document.activeElement` | Keep the optional schedule configuration explicit. |
| src/frontend/components/useScheduleDialog.ts:5 | `ref.current&&(active===document.body&#124;&#124;active instanceof HTMLElement&&ref.current.contains(active)&&active.matches(':disabled'))` | Keep Escape and keyboard focus within the active schedule dialog, including disabled-action transitions. |
| src/frontend/components/useScheduleDialog.ts:7 | `event.key==='Escape'` | Keep Escape and keyboard focus within the active schedule dialog, including disabled-action transitions. |
| src/frontend/components/useScheduleDialog.ts:8 | `event.key==='Tab'&&trap` | Keep Escape and keyboard focus within the active schedule dialog, including disabled-action transitions. |

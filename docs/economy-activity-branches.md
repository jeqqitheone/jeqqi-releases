# Reward and activity branch audit

Every explicit if statement in the concentrated new production modules is listed below. Assertions validate financial inputs, immutable predictions, existing audit identities and typed pause state before persistence. Existing timer, reward and Salah branches remain in their established modules.

37 explicit if statements in these modules. These are initialization/idempotency, UI lifecycle, clock/priority, native authorization and recovery boundaries; none introduces a second wallet or alternate Work-credit calculation. Pure filters, JSX conditional expressions and the data registry are not counted as if statements.

| Source | Exact condition |
| --- | --- |
| src/frontend/utils/achievement-actions.ts:15 | `typeof document==='undefined'&#124;&#124;document.hasFocus===undefined` |
| src/frontend/utils/achievement-actions.ts:15 | `s.events.some(e=>e.id===id)` |
| src/frontend/utils/achievement-facts.ts:17 | `fraction!==undefined` |
| src/frontend/utils/achievement-facts.ts:18 | `fraction!==undefined` |
| src/frontend/utils/achievement-facts.ts:26 | `date!==null` |
| src/frontend/utils/achievements.ts:15 | `s.achievements!==undefined` |
| src/frontend/utils/achievements.ts:18 | `Object.keys(data.unlocks).length>=25` |
| src/frontend/utils/achievements.ts:23 | `at<old.observedAt&#124;&#124;state.scheduledPause!==undefined` |
| src/frontend/utils/achievements.ts:28 | `prior!==null&&prior.date!==date` |
| src/frontend/utils/achievements.ts:32 | `data.unlocks[a.id]!==undefined&#124;&#124;!((facts[a.metric]??-Infinity)>=a.target)` |
| src/frontend/utils/achievements.ts:35 | `paid` |
| src/frontend/utils/achievements.ts:37 | `Object.keys(data.unlocks).length>=25&&data.unlocks['collection.p.10']===undefined` |
| src/frontend/utils/achievements.ts:42 | `d===undefined` |
| src/frontend/utils/achievements.ts:49 | `incoming===undefined&#124;&#124;persisted===undefined` |
| src/frontend/utils/achievements.ts:49 | `incoming.activatedAt!==persisted.activatedAt` |
| src/frontend/utils/activity-native.ts:4 | `!ACTIVITY_LOCK_AUTHORIZED&#124;&#124;!isTauri()` |
| src/frontend/utils/activity-pause.ts:14 | `p===undefined` |
| src/frontend/utils/activity-pause.ts:18 | `store.timelineEvents.some(row=>row.id===id)` |
| src/frontend/utils/activity-pause.ts:19 | `existing!==undefined` |
| src/frontend/utils/activity-pause.ts:26 | `p===undefined` |
| src/frontend/utils/task-estimates.ts:8 | `t.estimation!==undefined` |
| src/frontend/utils/task-estimates.ts:18 | `(locked?v.remaining:e.original)===value` |
| src/frontend/utils/task-estimates.ts:24 | `e===undefined` |
| src/frontend/hooks/useAchievements.ts:18 | `loading&#124;&#124;typeof document==='undefined'&#124;&#124;document.hasFocus===undefined` |
| src/frontend/hooks/useAchievements.ts:18 | `stopped` |
| src/frontend/hooks/useAchievements.ts:18 | `milestoneBalance(next)>milestoneBalance(before)` |
| src/frontend/components/Achievements.tsx:28 | `protectedState&#124;&#124;current!==null&#124;&#124;id===undefined` |
| src/frontend/components/Achievements.tsx:29 | `current===null` |
| src/frontend/components/Achievements.tsx:30 | `typeof document==='undefined'&#124;&#124;document.documentElement?.dataset===undefined` |
| src/frontend/components/Achievements.tsx:31 | `current===null&#124;&#124;protectedState` |
| src/frontend/components/ScheduledActivityPause.tsx:19 | `busy&#124;&#124;stopped&#124;&#124;current.current.loading` |
| src/frontend/components/ScheduledActivityPause.tsx:19 | `r.state.scheduledPause!==undefined` |
| src/frontend/components/ScheduledActivityPause.tsx:19 | `advanced.scheduledPause!.stage!==r.state.scheduledPause.stage&#124;&#124;at-r.state.scheduledPause.observedAt>=10000` |
| src/frontend/components/ScheduledActivityPause.tsx:19 | `ACTIVITY_LOCK_AUTHORIZED&&salah.active===null` |
| src/frontend/components/ScheduledActivityPause.tsx:21 | `display?.stage!=='fullscreen'` |
| src/frontend/components/ScheduledActivityPause.tsx:22 | `!pause` |
| src/frontend/components/ScheduledActivityPause.tsx:23 | `!display` |

Integration conditions: PersonalizationSettings records evidence only when the saved theme actually changes. SettingsCategories registers its observer only with a DOM and records an opened details element inside Settings. The existing startWork and transitionTracking entry points gain assertions rejecting an outstanding scheduled pause. Card chooses a fieldset for the explicitly disabled timer surface so its direct layout relationship is preserved. The existing completion-feedback null check now checks the original prediction. Task filters and sorts record only the dimension that actually changed. All previous conditions in those mature modules remain unchanged unless described in the main report.

Native conditions: activity_lock.rs uses an exhaustive action match; validates main-window authority, the disabled activation constant and Salah priority; rejects missing/bounded deadlines; deduplicates an existing occurrence lease; handles surface-application failure by preserving a recoverable lease; releases only at deadline, for Salah priority or for reasoned emergency recovery. Its poll has an early return when no managed ActivityGuard exists. Native error matches retain the lease after a failed restoration so the next backstop poll can retry. These distinctions are required to avoid a persistent surface after an OS operation fails. No OS account lock or Cold Turkey operation is added.

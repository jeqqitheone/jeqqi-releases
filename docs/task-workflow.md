# Due periods and Task Elapsed

The Tasks browser adds local calendar periods without changing saved tasks or Filter/Sort preferences. Weeks run Sunday through Saturday. Period ownership uses the first matching bucket in this order: Today, This Week, Next Week, This Month, Next Month, This Year, Later, No Due Date. At calendar overlaps the earlier bucket owns the task. All also retains Past due and Completed groups when the existing filters allow them. Empty groups disappear. Selected sorting remains authoritative within each group.

Estimate remains a prediction. Focused remains attributed task Work. Elapsed measures active-duty turnaround from the first genuine tracked Work until completion: Work, Break, Away and Pause Tracking count; idle/Off Duty do not. Switching tasks leaves previously started incomplete clocks running. Elapsed has no reward or wallet effect.

## Persistence and recovery

Optional `taskClock.version = 1` on each task contains chronological runs: genuine start, Focused baseline, completion, frozen Elapsed/Focused, estimate and committed estimate snapshots. A reopened task retains previous runs; a new run starts only with genuine Work. The current task Elapsed display sums its runs; history retains the individual completion snapshots. Per-run Focused snapshots subtract the reopening baseline so analytics do not count earlier Work twice.

Optional `taskDuty.version = 1` records a global active-duty ledger: first observation, latest heartbeat, mode, session runtime ID, confirmed intervals and ambiguous gaps. Ten-second heartbeats run on Main and Settings. Live display uses only a fresh tail (at most thirty seconds). Session storage retains the runtime ID across same-window navigation/reload. A new runtime or a heartbeat gap longer than thirty seconds during active duty records uncertainty instead of fabricating elapsed time. Known intervals and completed snapshots survive; an affected open run displays Unavailable. Off Duty gaps are excluded rather than made ambiguous. Midnight uses timestamps and never resets the clock. The existing Windows idle cutoff trims only retrospectively excluded Off Duty coverage.

Historical migration uses native first-Work events or native attributed earning segments, never creation time or untimed imports. Closed native mode history can establish historical Elapsed only when it has both a supported initial mode and an observed endpoint at the requested cutoff. Unsupported coverage remains Unavailable. Historical snapshot quantities without provenance remain unavailable. Optional fields preserve compatibility with older backups; malformed clock fields fail validation before restore/save.

## Presentation and analysis

Rows and Active Task show a compact secondary Elapsed line. Expanded details and the completed archive retain starts/completions and frozen snapshots. Analytics summarizes observed completed runs, Focused/Elapsed share and Elapsed/Estimate. Analyze My Data uses neutral supporting evidence only after five distinct tasks have supported Elapsed; Focused share needs five distinct paired tasks. Repeated completions of one task cannot satisfy that gate. Missing data never becomes zero, and no penalty or reward derives from turnaround.

Dev Feature Tests offers in-memory Task Elapsed Test (50m Focused, 95m Elapsed) and Task Switching Test (A: 20m Focused, 30m Elapsed). The existing compile-time/native Dev capability gates protect the surface. The scenarios write no accounting, history, production data or native control requests.

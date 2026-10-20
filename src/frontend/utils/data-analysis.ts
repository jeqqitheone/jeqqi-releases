import { taskTurnaround } from "./task-elapsed.ts";
import { buildAnalyticsSummary } from "./analytics-engine.ts";
import { actualFocusMinutes, focusSegmentsInRange, formatDuration, type ProductivityStore } from "./productivity.ts";
import { correctedEvents } from "./session-corrections.ts";
import { behaviorDate } from "./behavior-days.ts";
import { assertLocal } from "./local-records.ts";
import { hourLabel } from "./hour-label.ts";

export type AnalysisRange = "today" | "7d" | "30d" | "month" | "year" | "all";
export type AnalysisSection = "Work patterns" | "Task performance" | "Break & Wallet" | "Rewards" | "Best times / conditions" | "Changes from the previous period";
export interface Period { start: number | null; end: number }
export interface Finding {
  id: string; section: AnalysisSection; tone: "positive" | "attention" | "neutral";
  title: string; observed: string; interpretation: string; sources: string[];
  importance: number; sample: number; suggestion?: string;
}
export interface AnalysisReport {
  range: AnalysisRange; generatedAt: number; period: Period; previous: Period | null;
  periodLabel: string; previousLabel: string | null; comparable: boolean;
  summary: string; findings: Finding[]; primary: Finding[]; secondary: Finding[];
  suggestions: Array<{ findingId: string; text: string }>; unavailable: string[];
  metrics: ReturnType<typeof collectMetrics>; previousMetrics: ReturnType<typeof collectMetrics> | null;
}
const MINUTE = 60000;
const inside = (at: number, p: Period) => (p.start === null || at >= p.start) && at <= p.end;
const total = (values: number[]) => values.reduce((a, b) => a + b, 0);
const average = (values: number[]) => values.length ? total(values) / values.length : 0;
const median = (values: number[]) => { const s = [...values].sort((a,b) => a-b); return s.length ? (s[Math.floor((s.length - 1)/2)] + s[Math.floor(s.length/2)]) / 2 : 0; };
const duration = (minutes: number) => formatDuration(minutes).replace(/ h\b/g,"h").replace(/ min\b/g,"m").replace(/ sec\b/g,"s");
const optionalDuration = (minutes:number|null) => minutes === null ? "Unavailable" : duration(minutes);
const percent = (fraction: number) => `${Math.round(fraction * 100)}%`;
const dateLabel = (at: number) => new Date(at).toLocaleDateString("en-US", { month:"short", day:"numeric", year:"numeric" });
const periodLabel = (p: Period) => p.start === null ? `All recorded history through ${dateLabel(p.end)}` : `${dateLabel(p.start)} – ${dateLabel(p.end)}`;
const shiftDays = (at: number, days: number) => { const d = new Date(at); d.setDate(d.getDate()+days); return +d; };

// Calendar arithmetic preserves local midnight and clock time through daylight-saving changes.
export function analysisPeriods(range: AnalysisRange, now: number, store?: ProductivityStore): { current: Period; previous: Period | null } {
  assertLocal(Number.isFinite(now));
  const start = new Date(now); start.setHours(0,0,0,0);
  const starts = { today: +start, "7d": shiftDays(+start,-6), "30d": shiftDays(+start,-29), month: +new Date(start.getFullYear(),start.getMonth(),1), year: +new Date(start.getFullYear(),0,1), all: null };
  const current = { start: starts[range], end: now };
  if (range === "all") return { current, previous:null };
  if (range === "today") {
    const scorable = (store?.behaviorDays ?? []).filter(d => d.behaviorScore && d.final && d.date < behaviorDate(now)).map(d => d.date).sort().at(-1);
    const previousStart = scorable ? +new Date(`${scorable}T00:00:00`) : shiftDays(+start,-1);
    return { current, previous: { start:previousStart, end:shiftDays(previousStart,1)-1 } };
  }
  const priorStart = range === "7d" || range === "30d" ? shiftDays(current.start!,range === "7d" ? -7 : -30)
    : range === "month" ? +new Date(start.getFullYear(),start.getMonth()-1,1) : +new Date(start.getFullYear()-1,0,1);
  const end = new Date(now);
  const month = range === "month" ? end.getMonth()-1 : end.getMonth();
  const year = end.getFullYear() - Number(range === "year");
  const previousEnd = range === "7d" || range === "30d" ? shiftDays(now,range === "7d" ? -7 : -30)
    : +new Date(year,month,Math.min(end.getDate(),new Date(year,month+1,0).getDate()),end.getHours(),end.getMinutes(),end.getSeconds(),end.getMilliseconds());
  return { current, previous:{start:priorStart,end:previousEnd} };
}

function collectMetrics(store: ProductivityStore, p: Period) {
  const s = buildAnalyticsSummary(store,p.start,p.end);
  const events = correctedEvents(store,store.timelineEvents,p.end).filter(e => inside(Date.parse(e.timestamp),p));
  const segments = focusSegmentsInRange(store,p.start,p.end);
  const completed = store.tasks.filter(t => t.status === "completed" && t.completedAt !== null && inside(Date.parse(t.completedAt),p));
  const estimates = completed.flatMap(t => {
    const grant = store.economy?.grants.find(g => g.taskId === t.id);
    const plan = store.economy?.plans.find(g => g.taskId === t.id);
    const estimate = grant ? grant.estimateMinutes : plan?.estimateMinutes;
    return estimate !== undefined && estimate !== null && estimate > 0
      ? [{ taskId:t.id, category:t.category, estimate, actual:actualFocusMinutes(store,t.id,Date.parse(t.completedAt!)), original:t.originalExpectedEffort ?? null }] : [];
  });
  const ratios = estimates.map(t => (t.actual-t.estimate)/t.estimate);
  const grants = (store.economy?.grants ?? []).filter(g => inside(g.at,p));
  const reversals = (store.economy?.reversals ?? []).filter(r => inside(r.at,p));
  const hours = Array<number>(24).fill(0); const hourDays = new Set<string>();
  for (const segment of segments) {
    let cursor = Date.parse(segment.startedAt); const end = Date.parse(segment.endedAt);
    hourDays.add(behaviorDate(cursor));
    while (cursor < end) {
      const boundary = new Date(cursor); boundary.setMinutes(60,0,0);
      const next = Math.min(end,+boundary);
      assertLocal(next > cursor);
      hours[new Date(cursor).getHours()] += (next-cursor)/MINUTE; cursor = next;
    }
  }
  const scoreDays = (store.behaviorDays ?? []).filter(d => d.behaviorScore && d.final && inside(+new Date(`${d.date}T23:59:59.999`),p));
  const score = scoreDays.map(d => d.behaviorScore!);
  const recorded = [...store.segments.map(s => Date.parse(s.startedAt)),...store.timelineEvents.map(e => Date.parse(e.timestamp)),...(store.manualEntries ?? []).filter(e => !e.deleted).map(e => +new Date(`${e.date}T00:00:00`))];
  const firstRecorded = recorded.length ? Math.min(...recorded) : null;
  const due = completed.flatMap(t => t.dueDate && t.dueTime ? [{ completed:+new Date(t.completedAt!), due:+new Date(`${t.dueDate}T${t.dueTime}`) }] : []);
  return { turnaround:taskTurnaround(store,p.start,p.end), focus:s.focus, manualFocus:s.manual.focusMinutes, pauses:events.filter(e => e.type === "pause_started" || e.type === "away_started").length,
    resumes:events.filter(e => e.type === "resume_started").length, away:s.away, breaks:s.debt,breakReasons:s.breakReasons,
    switches:events.filter(e => e.type === "task_changed").length, hours,hourDays:hourDays.size,
    completed:completed.length, estimates, estimateMean:average(ratios), estimateMedian:median(ratios),
    accuracy:ratios.length ? ratios.filter(r => Math.abs(r) <= .15).length/ratios.length : null,
    grants:grants.length, continuityEligible:grants.filter(g => g.continuityReason !== "unavailable").length,
    continuitySuccess:grants.filter(g => g.continuity).length, rewardAccuracyEligible:grants.filter(g => g.estimateMinutes !== null && g.estimateMinutes > 0 && g.work >= 10).length,
    rewardAccuracySuccess:grants.filter(g => g.accuracy).length,
    rewards:Object.fromEntries((["completion","accuracyBonus","continuityBonus","effortBonus","amplification"] as const).map(k => [k,total(grants.map(g => g[k] ?? 0))])),
    rewardNet:total(grants.map(g => g.granted))+total(reversals.map(r=>r.delta)), rewardReversed:total(reversals.map(r => -r.delta)),
    capLost:total(grants.map(g => g.capReduction)), capDays:new Set(grants.filter(g => g.capReduction > 0).map(g => g.date)).size,
    rewardDebtRepaid:total(grants.map(g => g.debtRepaid)), rewardCredit:total(grants.map(g => g.credit)),
    categories:s.tasks.map(t => ({ label:t.category, minutes:t.minutes })), taskFocus:s.tasks,
    dueKnown:due.length, completedByDue:due.filter(t => t.completed <= t.due).length,
    scores:score.length ? { days:score.length, breakDiscipline:average(score.map(s=>s.breakDiscipline)),focusContinuity:average(score.map(s=>s.focusContinuity)),debtRecovery:average(score.map(s=>s.debtRecovery)),taskStability:average(score.map(s=>s.taskStability)),workRestBalance:average(score.map(s=>s.workRestBalance)) } : null,
    checkIns:store.checkInDates.filter(d => inside(+new Date(`${d}T12:00:00`),p)).length,
    firstRecorded };
}

// TODO: human review of specification-provided report labels and evidence-based English templates.
export function analyzeData(store: ProductivityStore, range: AnalysisRange, now: number): AnalysisReport {
  const {current,previous} = analysisPeriods(range,now,store);
  const m = collectMetrics(store,current), prev = previous ? collectMetrics(store,previous) : null;
  const exposureRatio = previous && current.start !== null ? (current.end-current.start)/(previous.end-previous.start!) : 0;
  const minimumDays = range === "today" ? 1 : 3;
  const comparable = !!prev && prev.firstRecorded !== null && prev.firstRecorded <= previous!.start! && m.focus.activeDays >= minimumDays && prev.focus.activeDays >= minimumDays && exposureRatio >= .8 && exposureRatio <= 1.2;
  const findings:Finding[] = []; const unavailable:string[] = [];
  const add = (f: Finding) => findings.push(f);
  const finding = (id:string,section:AnalysisSection,title:string,observed:string,interpretation:string,sources:string[],importance:number,sample:number,tone:Finding["tone"]="neutral",suggestion?:string) => add({id,section,title,observed,interpretation,sources,importance,sample,tone,suggestion});
  const delta = (value:number,old:number,unit:string) => `${value.toFixed(1)}${unit} now; ${old.toFixed(1)}${unit} previously; ${value >= old ? "+" : ""}${(value-old).toFixed(1)}${unit}${old > 0 ? ` / ${Math.round((value-old)/old*100)}%` : " (previously zero; percentage unavailable)"}.`;
  const sufficientFocus = m.focus.sessionCount >= 3;
  // TODO: human review of Latin evidence templates. Five completed intervals per reason are required.
  Object.entries(m.breakReasons).filter(([,value])=>value.count>=5).forEach(([reason,value])=>finding(`break-reason-${reason}`,"Break & Wallet","Break Reasons",`${reason}: ${value.count}; ${duration(value.averageMinutes)} average.`,"Only completed intervals are counted. These patterns do not establish causation.",["Break Reasons","Break intervals"],20,value.count));
  if (!comparable && previous) unavailable.push("Some older records do not contain enough detail for this comparison, or the periods have unequal coverage. At least three active days in each multi-day period and similar elapsed coverage are required.");
  if (sufficientFocus) finding("intervals","Work patterns","Focus continuity",`${duration(m.focus.averageMinutes)} average; ${duration(m.focus.medianMinutes)} median; ${duration(m.focus.longestMinutes)} longest across ${m.focus.sessionCount} intervals. ${m.pauses} pauses; ${m.resumes} resumes.`,"Interval lengths describe your recorded Work pattern; longer is not automatically better.",["Focus intervals","Average interval","Longest interval","Pauses","Resumes"],25,m.focus.sessionCount);
  if (comparable && prev && m.focus.sessionCount >= 3 && prev.focus.sessionCount >= 3) {
    const averageChange = m.focus.averageMinutes/Math.max(.001,prev.focus.averageMinutes)-1;
    const rate = m.switches/((m.focus.totalMinutes-m.manualFocus)/60 || 1), oldRate=prev.switches/((prev.focus.totalMinutes-prev.manualFocus)/60 || 1);
    if (Math.abs(averageChange) >= .15 && (averageChange > 0 ? rate <= oldRate : rate >= oldRate)) finding("focus-trend","Changes from the previous period","Focus continuity",`${delta(m.focus.averageMinutes,prev.focus.averageMinutes,"m average interval")} ${delta(rate,oldRate," switches/hour")}`,averageChange > 0 ? "Your sessions were generally more sustained than the previous period." : "Your recorded Work was more fragmented than the previous period.",["Average interval","Task switches","Total focus"],50+Math.min(25,Math.abs(averageChange)*30),m.focus.sessionCount,averageChange > 0 ? "positive":"attention");
    if (Math.abs(rate-oldRate) >= .5) finding("switch-trend","Changes from the previous period","Task switching",`${delta(m.switches,prev.switches," switches")} ${delta(rate,oldRate," switches/hour")}`,rate < oldRate ? "Switching fell relative to focused Work time." : "Switching rose relative to focused Work time.",["Task switches","Total focus"],55+Math.min(20,Math.abs(rate-oldRate)*5),m.focus.sessionCount,rate<oldRate ? "positive":"attention");
    if (m.estimates.length >= 5 && prev.estimates.length >= 5 && Math.abs(m.accuracy!-prev.accuracy!) >= .15) finding("accuracy-trend","Changes from the previous period","Estimate accuracy",`${percent(m.accuracy!)} within 15% of committed estimate, versus ${percent(prev.accuracy!)}.`,m.accuracy! > prev.accuracy! ? "Estimate accuracy improved." : "Estimate accuracy fell.",["Committed estimates","Completed task Work"],65,m.estimates.length,m.accuracy! > prev.accuracy! ? "positive":"attention");
    if (m.breaks.debtCoverage === "complete" && prev.breaks.debtCoverage === "complete" && Math.abs(m.breaks.deepestDebtMinutes-prev.breaks.deepestDebtMinutes) >= 5) finding("debt-trend","Changes from the previous period","Break Debt change",delta(m.breaks.deepestDebtMinutes,prev.breaks.deepestDebtMinutes,"m deepest debt"),m.breaks.deepestDebtMinutes < prev.breaks.deepestDebtMinutes ? "Recorded debt was shallower." : "Recorded debt was deeper.",["Deepest debt","Debt coverage"],80,Math.max(1,m.breaks.episodeCount),m.breaks.deepestDebtMinutes < prev.breaks.deepestDebtMinutes ? "positive":"attention");
    if (m.breaks.repaidEpisodeCount >= 3 && prev.breaks.repaidEpisodeCount >= 3 && m.breaks.averageRepaymentMinutes !== null && prev.breaks.averageRepaymentMinutes !== null && Math.abs(m.breaks.averageRepaymentMinutes-prev.breaks.averageRepaymentMinutes) >= 5) finding("recovery-trend","Changes from the previous period","Debt recovery change",delta(m.breaks.averageRepaymentMinutes,prev.breaks.averageRepaymentMinutes,"m average repayment"),m.breaks.averageRepaymentMinutes < prev.breaks.averageRepaymentMinutes ? "Recorded debt was repaid faster." : "Recorded debt took longer to repay.",["Average repayment duration","Debt episodes fully repaid"],70,m.breaks.repaidEpisodeCount,m.breaks.averageRepaymentMinutes < prev.breaks.averageRepaymentMinutes ? "positive":"attention");
  }
  const switchingRate = m.switches/((m.focus.totalMinutes-m.manualFocus)/60 || 1);
  if (sufficientFocus && switchingRate >= 3) finding("switching","Work patterns","Task switching",`${m.switches} switches across ${duration(m.focus.totalMinutes)} focused Work (${switchingRate.toFixed(1)}/hour).`,"Frequent switching coincided with your recorded Work; the data does not establish why.",["Task switches","Total focus"],70,m.focus.sessionCount,"attention","Try staying with one active assignment until a natural stopping point.");
  if (sufficientFocus && m.away.totalMinutes > 0) finding("away","Work patterns","Away and interruptions",`${duration(m.away.totalMinutes)} Away (${Math.round(m.away.shareOfTrackedTime)}% of tracked time). ${Object.entries(m.away.reasonCounts).map(([k,v])=>`${k}: ${v}`).join("; ")}.`,"Away is separate from discretionary Break and does not imply unproductive time.",["Away time","Away share","Away reasons"],20,m.away.count);
  if (m.completed > 0) finding("completed","Task performance","Completed tasks",`${m.completed} completed in this period. ${m.dueKnown >= 5 ? `${m.completedByDue}/${m.dueKnown} finished by their currently saved due date/time.` : "Historical deadline performance is unavailable."}`,"Completion counts use recorded completion times. Current due values do not establish the original deadline.",["Task completion timestamps","Saved due dates/times"],20,m.completed);
  if (m.turnaround.tasks >= 5) finding("task-turnaround","Task performance","Elapsed",`${m.turnaround.known} tasks · ${duration(m.turnaround.average!)}${m.turnaround.pairedTasks>=5 ? ` · Focused / Elapsed ${percent(m.turnaround.focusedShare!)}`:""}`,"How much active-duty time passed between first genuinely starting this task and completing it, excluding Off Duty.",["Elapsed","Focused","Task completion timestamps"],35,m.turnaround.tasks);
  if (m.estimates.length >= 5) finding("estimates","Task performance","Estimate accuracy",`${percent(m.accuracy!)} within 15% of committed estimates. Median difference ${percent(m.estimateMedian)}; mean ${percent(m.estimateMean)}.`,m.estimateMedian > .15 ? "Recorded tasks tended to take more Work than forecast." : m.estimateMedian < -.15 ? "Recorded tasks tended to take less Work than forecast." : "Recorded task forecasts were generally close to actual Work.",["Committed estimates","Completed task Work"],60+Math.min(15,Math.abs(m.estimateMedian)*20),m.estimates.length,m.accuracy! >= .7 ? "positive": "attention",m.accuracy! < .7 ? "Review similar completed tasks before setting future estimates." : undefined);
  else unavailable.push("Not enough completed tasks yet to identify a reliable estimate pattern. Five positive committed estimates are required; current edited estimates are not substituted.");
  for (const category of ["School","Work","Personal"]) {
    const rows = m.estimates.filter(t => t.category === category);
    if (rows.length >= 5 && Math.abs(median(rows.map(t=>(t.actual-t.estimate)/t.estimate))) > .2) finding(`category-${category}`,"Task performance",`${category} forecasting`,`${rows.length} completed tasks; median forecast difference ${percent(median(rows.map(t=>(t.actual-t.estimate)/t.estimate)))}.`,"This category has a measurable forecasting gap in the recorded sample.",["Focus by Category","Committed estimates"],40,rows.length,"attention");
  }
  const low = m.estimates.filter(t=>t.original !== null && t.original >=4 && t.original <=6), high=m.estimates.filter(t=>t.original !== null && t.original >=8);
  if (low.length >= 5 && high.length >= 5) finding("effort","Task performance","Original Expected Effort",`Original 8–10: ${duration(median(high.map(t=>t.actual)))} median Work (${high.length} tasks); original 4–6: ${duration(median(low.map(t=>t.actual)))} (${low.length} tasks).`,"Original effort is a subjective planning rating. This association does not establish causation.",["originalExpectedEffort","Completed task Work"],45,low.length+high.length);
  else unavailable.push("Original Expected Effort comparison needs five completed tasks in each original 4–6 and 8–10 group. Missing provenance is not inferred.");
  if (m.continuityEligible >= 5) finding("continuity","Task performance","Task continuity",`${m.continuitySuccess}/${m.continuityEligible} eligible completed tasks retained continuity; ${m.switches} switches in this period.`,"Continuity uses recorded eligibility, not an assumption that every task could earn the bonus.",["Continuity eligibility","Task Continuity Bonus","Task switches"],55,m.continuityEligible,m.continuitySuccess/m.continuityEligible >= .7 ? "positive":"neutral");
  const d=m.breaks;
  if (d.expiredCreditMinutes >= 5 && d.expiredCreditMinutes >= d.breakEarnedMinutes * .1 || d.carriedCreditMinutes >= 5) finding("expiration","Break & Wallet","Break credit expired",`${duration(d.expiredCreditMinutes)} expired through scheduled resets · Carryover retained: ${duration(d.carriedCreditMinutes)}`,"Automatically expires unused positive Break Wallet credit on the schedule you choose. Break Debt is not cleared.",["Break credit expired"],35,Math.max(1,m.focus.activeDays));
  if (d.hasActivityData && d.earnedComplete && d.takenComplete) finding("rest","Break & Wallet","Work/rest balance",`${duration(d.breakEarnedMinutes)} normal Break earned; ${duration(d.breakTakenMinutes)} taken; ${d.utilization === null ? "utilization unavailable" : `${percent(d.utilization)} utilization`}; ${duration(d.correctionMinutes)} direct wallet corrections.`,"Using earned Break is normal rest. Net activity excludes administrative wallet movements and is not your current wallet balance.",["Break earned","Break taken","Break utilization","Manual correction","Net Break balance change"],30,Math.max(1,m.focus.activeDays));
  else unavailable.push("Break earning/use history is incomplete; wallet utilization and balance stability are unavailable.");
  if (d.debtCoverage !== "none" && d.episodeCount > 0) finding("debt","Break & Wallet","Break Debt",`${d.episodeCount} episodes; ${duration(d.deepestDebtMinutes)} deepest; ${optionalDuration(d.averageDebtDepthMinutes)} average depth; ${optionalDuration(d.medianEpisodeDepthMinutes)} median depth; ${duration(d.timeBelowZeroMinutes)} below zero; ${duration(d.breakOverrunMinutes)} overrun. ${d.debtCoverage} coverage.`,"Debt describes spending beyond available Break, rather than the use of earned rest.",["Debt episodes","Deepest debt","Average debt depth","Median episode depth","Time below zero","Break overrun"],85, d.episodeCount,"attention",d.episodeCount >= 3 ? "Review the recorded overruns before planning your next Break." : undefined);
  if (d.repaidEpisodeCount >= 3 && d.averageRepaymentMinutes !== null) finding("recovery","Break & Wallet","Debt recovery",`${d.repaidEpisodeCount} repaid; ${d.unresolvedEpisodeCount} unresolved; ${duration(d.debtRepaidMinutes)} earned credit repaid; ${duration(d.averageRepaymentMinutes)} average repayment.`,"Recorded recovery is separate from wallet adjustments or resets.",["Debt episodes fully repaid","Unresolved episodes","Total debt repaid","Average repayment duration"],65,d.repaidEpisodeCount,"positive");
  if (m.grants > 0) finding("rewards","Rewards","Special reward contributions",`${Object.entries(m.rewards).map(([key,v])=>`${({completion:"Completion Dividend",accuracyBonus:"Estimate Accuracy Bonus",continuityBonus:"Task Continuity Bonus",effortBonus:"Expected Effort Bonus",amplification:"Streak amplification"} as Record<string,string>)[key]}: ${duration(v)}`).join("; ")}. Net granted ${duration(m.rewardNet)}; ${duration(m.rewardReversed)} corrections. ${m.rewardAccuracySuccess}/${m.rewardAccuracyEligible} accuracy-eligible grants succeeded. ${duration(m.rewardDebtRepaid)} repaid debt at grant time.`,"Component amounts are calculated before the shared daily cap. Debt repayment is the recorded grant-time amount; later corrections are shown separately.",["Reward grants","Reward reversals","Accuracy eligibility","Debt repaid by rewards"],35,m.grants);
  if (m.capDays >= 2) finding("cap","Rewards","Daily special-bonus cap",`${duration(m.capLost)} calculated reward was limited across ${m.capDays} days.`,"The shared 30-minute daily special-bonus cap limited rewards; it does not cap normal Work earnings.",["Daily-cap reduction","Reward dates"],65,m.capDays,"neutral");
  if (m.hourDays >= 3 && m.focus.sessionCount >= 6) {
    const windows = Array.from({length:24},(_,h)=>({h,minutes:total([m.hours[h],m.hours[(h+1)%24],m.hours[(h+2)%24]])})).sort((a,b)=>b.minutes-a.minutes || a.h-b.h);
    const w=windows[0];
    if (w.minutes >= total(m.hours)*.4) finding("hours","Best times / conditions","Time-of-day tendency",`${percent(w.minutes/total(m.hours))} of timed Work occurred between ${hourLabel(w.h)} and ${hourLabel((w.h+3)%24)} across ${m.hourDays} active days.`,"This was your most-used Work window, not necessarily your best concentration window. Manual Focus has no timed placement.",["Timed focus segments","Time of day"],45,m.hourDays,"neutral");
  } else unavailable.push("Time-of-day patterns need at least six timed intervals across three active days.");
  if (m.categories.length && sufficientFocus) {
    const categories = [...new Set(m.categories.map(t=>t.label))].map(label=>({label,minutes:total(m.categories.filter(t=>t.label===label).map(t=>t.minutes))})).sort((a,b)=>b.minutes-a.minutes || a.label.localeCompare(b.label));
    const leading=[...m.taskFocus].sort((a,b)=>b.minutes-a.minutes || a.label.localeCompare(b.label))[0];
    finding("category","Task performance","Focus allocation",`${categories.map(c=>`${c.label}: ${duration(c.minutes)}`).join("; ")}. Most recorded task Work: ${leading?.label ?? "No task"}.`,"Category and task labels reflect current saved labels; historical edits cannot be reconstructed.",["Focus by Task","Focus by Category","Manual Focus"],15,m.focus.sessionCount);
  }
  if (m.scores && m.scores.days >= 3) finding("behavior","Work patterns","Consistency indicators",`${m.checkIns} check-ins; ${m.scores.days} scorable days. Break discipline ${m.scores.breakDiscipline.toFixed(0)}; focus continuity ${m.scores.focusContinuity.toFixed(0)}; debt recovery ${m.scores.debtRecovery.toFixed(0)}; task stability ${m.scores.taskStability.toFixed(0)}; Work/rest balance ${m.scores.workRestBalance.toFixed(0)}.`,"Behavior Score is a J.E.Q.Q.I. heuristic, not a scientific productivity measurement. Its formula is unchanged.",["Behavior Score components","Recorded check-ins"],10,m.scores.days);
  if (!sufficientFocus) unavailable.push("Not enough data yet. At least three timed focus intervals are required for Work-pattern interpretation.");
  const ranked = findings.sort((a,b)=>b.importance-a.importance || b.sample-a.sample || a.id.localeCompare(b.id));
  const primary=ranked.slice(0,8),secondary=ranked.slice(8);
  const summary = `You logged ${duration(m.focus.totalMinutes)} of focused Work (${duration(m.manualFocus)} manual) and completed ${m.completed} tasks. ${primary.slice(0,2).map(f=>f.interpretation).join(" ") || "Not enough data yet to identify a reliable pattern."}`;
  return {range,generatedAt:now,period:current,previous,periodLabel:periodLabel(current),previousLabel:previous ? periodLabel(previous):null,comparable,summary,findings:ranked,primary,secondary,
    suggestions:ranked.filter(f=>f.suggestion).slice(0,3).map(f=>({findingId:f.id,text:f.suggestion!})),unavailable,metrics:m,previousMetrics:prev};
}

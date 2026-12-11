export interface TimerState {
  scheduledPause?: import("../frontend/utils/activity-pause.ts").ScheduledPause;
  mode: "idle" | "working" | "breaking" | "paused" | "tracking_paused" | "off_duty";
  workStartTime: number | null;
  breakStartTime: number | null;
  savedBreakMinutes: number;
  breakFraction: number;
  totalWorkTime: number;
  totalBreakTime: number;
  manualWorkTime?: number;
  manualBreakTime?: number;
  sessionStartedAt: number | null;
  // Legacy paused means Away; tracking_paused is neutral tracking suspension.
  trackingPausedAt?: number | null;
  sessionEndedAt?: number | null;
  sessionId?: string;
  breakLimitAt?: number | null;
  // The absolute grace deadline belongs to one continuous Break, not to its accounting slices.
  breakGraceEndsAt?: number | null;
  breakGraceUsed?: boolean;
  breakDebtGraceSeconds?: number;
  runStartedAt?: number | null;
  breakBudgetMinutes?: number | null;
  breakEndBalance?: number | null;
}

export interface SessionStats { 
  workTime: number;
  breakTime: number;
  efficiency: number; 
}

export interface TaskRecord {
  estimation?: import("../frontend/utils/task-estimates.ts").TaskEstimate;
  canvas?: import("../frontend/utils/canvas-records.ts").CanvasLink;
  notes?:string|null;
  priority?:string|null;
  external?: import("../frontend/utils/notion-sync.ts").ExternalTask;
  manualOrder?: number;
  taskClock?: import("../frontend/utils/task-elapsed.ts").TaskClock;
  id: string;
  title: string;
  category: TaskCategory | null;
  legacyCategory?: string | null;
  estimateMinutes: number | null;
  actualFocusMinutes: number;
  status: "open" | "completed";
  createdAt: string;
  completedAt: string | null;
  dueDate: string | null;
  dueTime: string | null;
  expectedEffort: ExpectedEffort;
  readonly originalExpectedEffort?: ExpectedEffort | null;
  subtasks: SubtaskRecord[];
  requiresYoutube?: boolean;
  youtubeRequestedAt?: number | null;
  youtubeEligibleAt?: number | null;
}

export type TaskCategory = "School" | "Work" | "Personal";
export type ExpectedEffort = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export interface SubtaskRecord {
  id: string;
  title: string;
  completed: boolean;
  order: number;
}

export interface TaskFocusSegment {
  earning?: import("../frontend/utils/rewards.ts").Earning;
  taskId: string | null;
  startedAt: string;
  endedAt: string;
  focusRating?: 1 | 2 | 3 | 4 | 5;
  tags?: string[];
}

export type ProductivityEventType =
  | "scheduled_activity_paused"
  | "scheduled_activity_resumed"
  | "scheduled_activity_recovered"
  | "salah_started"
  | "salah_completed"
  | "subtasks_reordered"
  | "tasks_reordered"
  | "subtask_renamed"
  | "wallet_auto_reset"
  | "focus_started"
  | "focus_stopped"
  | "break_started"
  | "break_ended"
  | "pause_started"
  | "away_started"
  | "resume_started"
  | "task_changed"
  | "task_completed"
  | "task_reopened"
  | "estimate_changed"
  | "goal_reached"
  | "check_in_logged"
  | "break_balance_changed"
  | "debt_began"
  | "debt_repaid"
  | "off_duty_started"
  | "active_period_started"
  | "checkpoint_reached"
  | "behavior_sample"
  | "tracking_paused"
  | "tracking_resumed"
  | "session_started"
  | "session_time_corrected"
  | "wallet_empty"
  | "session_ended";

export interface ProductivityEvent {
  id: string;
  type: ProductivityEventType;
  timestamp: string;
  metadata?: Record<string, string | number | null>;
}

export type AwayReason = "Food" | "Bathroom" | "Ibadah" | "Gym" | "School" | "Interruption" | "Needed to step away" | "Other" | "Skip";
export type BreakActivity = "Leisure" | "Food" | "Gym" | "Other" | "Skip";

export type AppearanceMode = "light" | "dark" | "system";
//hi there
export type BreakFraction = {
  value: number;
  label: string;
  description: string;
};

export interface GroupMemberState {
  mode: "idle" | "working" | "breaking" | "paused";
  workStartTime: number | null;
  breakStartTime: number | null;
  displayName: string | null;
  sessionIntent: string | null;
  breakFraction: number;
}

export type TimerEventType =
  | "work_started"
  | "break_started"
  | "work_resumed"
  | "pause_started"
  | "big_break_started"
  | "session_reset"
  | "break_fraction_changed"
  | "intent_set"
  | "intent_cleared"
  | "nudge"
  | "tagtime_ping";

export interface TimerEvent {
  eventType: TimerEventType;
  timestamp: number;
  metadata?: Record<string, unknown>;
}

export interface TimerEventLog extends TimerEvent {
  id: number;
  userId: string;
  displayName: string;
}

export type NotificationTypes = "success" | "info" | "warning" | "default";

export interface IntentSummary {
  intent: string;
  sessionCount: number;
  totalWorkTime: number;
  avgSessionLength: number;
  daysWorked: number;
  lastWorked: string;
}

export interface PeriodSummary {
  period: string;
  totalWorkTime: number;
  totalBreakTime: number;
  sessionCount: number;
}

export interface BehaviorComponents {
  breakDiscipline: number;
  focusContinuity: number;
  debtRecovery: number;
  taskStability: number;
  workRestBalance: number;
}

export interface BehaviorScore extends BehaviorComponents {
  version: 1;
  total: number;
  computedAt: string;
  metrics: {
    focusMinutes: number;
    breakMinutes: number;
    awayCount: number;
    maxDebtMinutes: number;
    endDebtMinutes: number;
    microFocusSegments: number;
    taskSwitches: number;
    longestWorkMinutes: number;
  };
}

// A Behavior Day aggregates native activity on one local calendar date.
export interface BehaviorDay {
  aggregation: "day";
  date: string;
  startedAt: string;
  endedAt: string;
  final: boolean;
  behaviorScore?: BehaviorScore;
}

export interface SessionRecord {
  manualWorkTime?: number;
  manualBreakTime?: number;
  id: string | number;
  intent: string | null;
  workTime: number;       // minutes
  breakTime: number;      // minutes
  startedAt: string;      // ISO string
  endedAt: string;        // ISO string
  breakFraction?: number;
  awayTime?: number;
  pausedTime?: number;
  explicitSession?: boolean;
  taskId?: string | null;
  category?: TaskCategory | null;
  focusSegments?: TaskFocusSegment[];
  events?: ProductivityEvent[];
  behaviorScore?: BehaviorScore;
}

export interface SessionPage {
  sessions: SessionRecord[];
  nextCursor: string | null;  // started_at of last item, null if no more pages
}

export interface VersionedTimerState extends TimerState {
  version: number;
  displayName?: string | null;
  sessionIntent?: string | null;
}

export interface IntentEvent {
  eventType: "intent_set" | "intent_cleared";
  timestamp: number;
  intent: string | null;
}

export interface GlobalAggregate {
  totalSessions: number;
  totalWorkTime: number;    // minutes
  totalBreakTime: number;   // minutes
  avgSessionLength: number; // minutes
  distinctIntents: number;
  firstSessionDate: string | null;
}

export type RecommendationAction =
  | { kind: "merge_intents"; sourceIntents: string[]; targetIntent: string };

export interface GoalRecommendation {
  type: "dormant_intent" | "declining_sessions" | "streak" | "suggestion" | "merge_intents";
  title: string;
  detail: string;
  intentName?: string | null;
  action?: RecommendationAction | null;
}

export interface WeeklyDigest {
  topIntents: Array<{ intent: string; totalMinutes: number }>;
  totalHoursWorked: number;
  totalSessions: number;
  patterns: string[];
}

export interface InsightsResponse {
  recommendations: GoalRecommendation[];
  weeklyDigest: WeeklyDigest;
  generatedAt: string;
}

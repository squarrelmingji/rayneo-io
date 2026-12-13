import type { AppState, GlassesStateName, Lang, PhoneStateName, Timer } from "./types";

export const MIN = 60_000;
/** 镜上旋钮阶梯 = 手机预设 chip（features: presetLadderMs） */
export const PRESET_LADDER_MS = [1, 2, 3, 5, 10, 15].map((m) => m * MIN);
export const DEFAULT_DURATION_MS = 5 * MIN;
export const MAX_DURATION_MS = (99 * 3600 + 59 * 60 + 59) * 1000;
export const IDLE_COLLAPSE_MS = 5_000;
export const FORCE_EXPAND_MS = 10_000;
export const RING_MS = 60_000;

export type AppEvent =
  | { type: "set_lang"; lang: Lang }
  | { type: "tick"; now: number }
  // 镜上旋钮：转动 = knob_step ±1，按下 = knob_press
  | { type: "knob_step"; dir: 1 | -1 }
  | { type: "knob_press" }
  // 手机触控
  | { type: "phone_set_draft"; ms: number }
  | { type: "phone_apply_preset"; ms: number }
  | { type: "phone_start" }
  | { type: "pause" }
  | { type: "resume" }
  | { type: "cancel" }
  | { type: "finish" }
  | { type: "add_one_minute" };

/** 转一格：吸附到该方向最近的阶梯值；端点停住（不循环） */
export function stepDuration(current: number, dir: 1 | -1): number {
  if (dir > 0) return PRESET_LADDER_MS.find((v) => v > current) ?? current;
  return [...PRESET_LADDER_MS].reverse().find((v) => v < current) ?? current;
}

export function canStep(current: number, dir: 1 | -1): boolean {
  return stepDuration(current, dir) !== current;
}

export function remainingMs(state: AppState): number {
  const { timer, now } = state;
  if (timer.status === "paused") return timer.remainingMs ?? 0;
  if (timer.endAt == null) return timer.durationMs;
  return Math.max(0, timer.endAt - now);
}

export function overdueMs(state: AppState): number {
  return state.timer.endAt == null ? 0 : Math.max(0, state.now - state.timer.endAt);
}

export function glassesState(state: AppState): GlassesStateName {
  const s = state.timer.status;
  if (s === "running") {
    return state.collapsed && remainingMs(state) > FORCE_EXPAND_MS ? "running_ambient" : "running_expanded";
  }
  return s;
}

export function phoneState(state: AppState): PhoneStateName {
  const s = state.timer.status;
  return s === "ringing" || s === "overdue" ? "done" : s;
}

/** 镜上当前屏的动作列表（focusIndex 对应下标） */
export function glassesActions(state: AppState): string[] {
  switch (glassesState(state)) {
    case "setting":
      return ["start_timer"];
    case "running_expanded":
      return ["pause_timer", "cancel_timer"];
    case "paused":
      return ["resume_timer", "cancel_timer"];
    case "ringing":
    case "overdue":
      return ["finish_timer", "add_one_minute"];
    default:
      return [];
  }
}

function start(state: AppState, durationMs: number): AppState {
  const timer: Timer = {
    status: "running",
    durationMs,
    endAt: state.now + durationMs,
    remainingMs: null,
    lastDurationMs: durationMs,
  };
  return { ...state, timer, focusIndex: 0, collapsed: false, lastInputAt: state.now };
}

function toSetting(state: AppState): AppState {
  const last = state.timer.lastDurationMs;
  return {
    ...state,
    timer: { ...state.timer, status: "setting", endAt: null, remainingMs: null },
    focusIndex: 0,
    collapsed: false,
    glassesDraftMs: last,
    phoneDraftMs: last,
  };
}

function runAction(state: AppState, action: string): AppState {
  switch (action) {
    case "start_timer":
      return start(state, state.glassesDraftMs);
    case "pause_timer":
      return applyEvent(state, { type: "pause" });
    case "resume_timer":
      return applyEvent(state, { type: "resume" });
    case "cancel_timer":
      return applyEvent(state, { type: "cancel" });
    case "finish_timer":
      return applyEvent(state, { type: "finish" });
    case "add_one_minute":
      return applyEvent(state, { type: "add_one_minute" });
    default:
      return state;
  }
}

/** 纯函数转移；两端共用。rapp 里搬进 store。 */
export function applyEvent(state: AppState, event: AppEvent): AppState {
  const { timer } = state;
  switch (event.type) {
    case "set_lang":
      return { ...state, lang: event.lang };

    case "tick": {
      let next: AppState = { ...state, now: event.now };
      if (timer.status === "running" && timer.endAt != null && event.now >= timer.endAt) {
        next = { ...next, timer: { ...timer, status: "ringing" }, focusIndex: 0, collapsed: false };
      } else if (timer.status === "ringing" && timer.endAt != null && event.now - timer.endAt >= RING_MS) {
        next = { ...next, timer: { ...timer, status: "overdue" } };
      } else if (timer.status === "running" && !state.collapsed && event.now - state.lastInputAt >= IDLE_COLLAPSE_MS) {
        next = { ...next, collapsed: true };
      }
      return next;
    }

    case "knob_step": {
      const input = { ...state, lastInputAt: state.now };
      const view = glassesState(state);
      if (view === "running_ambient") return { ...input, collapsed: false }; // 只展开
      if (view === "setting") return { ...input, glassesDraftMs: stepDuration(state.glassesDraftMs, event.dir) };
      const count = glassesActions(state).length;
      const focusIndex = Math.min(count - 1, Math.max(0, state.focusIndex + event.dir)); // 到头不循环
      return { ...input, focusIndex };
    }

    case "knob_press": {
      const input = { ...state, lastInputAt: state.now };
      if (glassesState(state) === "running_ambient") return { ...input, collapsed: false }; // 只展开
      const action = glassesActions(state)[state.focusIndex];
      return action ? runAction(input, action) : input;
    }

    case "phone_set_draft":
      return { ...state, phoneDraftMs: Math.min(MAX_DURATION_MS, Math.max(0, event.ms)) };
    case "phone_apply_preset":
      return { ...state, phoneDraftMs: event.ms };
    case "phone_start":
      return state.phoneDraftMs > 0 && timer.status === "setting" ? start(state, state.phoneDraftMs) : state;

    case "pause":
      if (timer.status !== "running") return state;
      return {
        ...state,
        timer: { ...timer, status: "paused", remainingMs: remainingMs(state), endAt: null },
        focusIndex: 0,
        collapsed: false,
      };
    case "resume":
      if (timer.status !== "paused") return state;
      return {
        ...state,
        timer: { ...timer, status: "running", endAt: state.now + (timer.remainingMs ?? 0), remainingMs: null },
        focusIndex: 0,
        collapsed: false,
        lastInputAt: state.now,
      };
    case "cancel":
      return timer.status === "running" || timer.status === "paused" ? toSetting(state) : state;
    case "finish":
      return timer.status === "ringing" || timer.status === "overdue" ? toSetting(state) : state;
    case "add_one_minute":
      if (timer.status !== "ringing" && timer.status !== "overdue") return state;
      {
        // +1 分钟不覆盖 lastDurationMs：下次打开仍预选原时长
        const next = start(state, MIN);
        return { ...next, timer: { ...next.timer, lastDurationMs: timer.lastDurationMs } };
      }
    default:
      return state;
  }
}

export function createState(partial?: Partial<AppState>, now = Date.now()): AppState {
  return {
    timer: {
      status: "setting",
      durationMs: DEFAULT_DURATION_MS,
      endAt: null,
      remainingMs: null,
      lastDurationMs: DEFAULT_DURATION_MS,
    },
    now,
    lang: "zh",
    focusIndex: 0,
    collapsed: false,
    lastInputAt: now,
    glassesDraftMs: DEFAULT_DURATION_MS,
    phoneDraftMs: DEFAULT_DURATION_MS,
    ...partial,
  };
}

const STATE_NAMES = [
  "setting",
  "running_expanded",
  "running_ambient",
  "paused",
  "ringing",
  "overdue",
  "running",
  "done",
] as const;

/**
 * 截图 / 评审冻结态：?state=<镜上或手机状态名>&lang=zh|en
 * 冻结态用固定样例数值（5 分钟计时，剩 3:42 / 超时 1:23）。
 */
export function stateFromSearch(search = location.search): { state: AppState; frozen: boolean } {
  const q = new URLSearchParams(search);
  const lang = q.get("lang") === "en" ? "en" : "zh";
  const name = q.get("state") as (typeof STATE_NAMES)[number] | null;
  const now = Date.now();
  const base = createState({ lang }, now);
  if (!name || !STATE_NAMES.includes(name)) return { state: base, frozen: false };

  const d = DEFAULT_DURATION_MS;
  const left = 3 * MIN + 42_000;
  const mk = (timer: Partial<Timer>, extra: Partial<AppState> = {}): AppState => ({
    ...base,
    timer: { ...base.timer, durationMs: d, ...timer },
    ...extra,
  });
  const states: Record<(typeof STATE_NAMES)[number], AppState> = {
    setting: base,
    running_expanded: mk({ status: "running", endAt: now + left }),
    running_ambient: mk({ status: "running", endAt: now + left }, { collapsed: true }),
    running: mk({ status: "running", endAt: now + left }),
    paused: mk({ status: "paused", remainingMs: left }),
    ringing: mk({ status: "ringing", endAt: now - 2_000 }),
    overdue: mk({ status: "overdue", endAt: now - 83_000 }),
    done: mk({ status: "ringing", endAt: now - 2_000 }),
  };
  return { state: states[name], frozen: true };
}

/** m:ss；≥1 小时 h:mm:ss */
export function formatClock(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

/** 手机 hh:mm:ss */
export function formatHms(ms: number): string {
  const total = Math.ceil(ms / 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${p(Math.floor(total / 3600))}:${p(Math.floor((total % 3600) / 60))}:${p(total % 60)}`;
}

export function splitHms(ms: number): [number, number, number] {
  const total = Math.round(ms / 1000);
  return [Math.floor(total / 3600), Math.floor((total % 3600) / 60), total % 60];
}

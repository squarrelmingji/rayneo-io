import { timers } from "rapp";
import { applyEvent, createState, type AppEvent, type AppState, type Timer } from "../domain/timer";
import { saveTimer } from "../repo/timerRepo";
import { startChime, stopChime } from "../audio/chime";

/**
 * 单一共享 store：JS 只在 Leader（手机）跑一份，眼镜 / 手机两个 Scene 都订阅它。
 * 副作用（持久化、提示音、tick）只在这里，Scene 只 dispatch。
 */
export type Listener = (next: AppState, prev: AppState) => void;

const TICK_MS = 250; // ponytail: 固定 250ms 轮询；叶子 State 去重后实际 ≤1Hz 改 UI。省电要紧时按状态降频。
let state: AppState = createState();
const listeners = new Set<Listener>();
let ticker: unknown = null;

export function getState(): AppState {
  return state;
}

function commit(next: AppState): void {
  const prev = state;
  if (next === prev) return;
  state = next;
  if (next.timer !== prev.timer) saveTimer(next.timer);
  if (next.timer.status === "ringing") startChime();
  else stopChime();
  for (const l of [...listeners]) {
    try {
      l(next, prev);
    } catch (e) {
      console.warn("[glance_timer] listener failed", e);
    }
  }
}

/** 先把 now 推到真实时间，转移里的 endAt 才准 */
export function dispatch(event: AppEvent): void {
  commit(applyEvent({ ...state, now: Date.now() }, event));
}

export function tick(): void {
  commit(applyEvent(state, { type: "tick", now: Date.now() }));
}

/** 启动时用持久化的计时恢复（timer_restore）；预选值 = 上次时长 */
export function hydrate(timer: Timer | null): void {
  if (!timer) return;
  const draft = timer.lastDurationMs;
  commit(createState({ timer, glassesDraftMs: draft, phoneDraftMs: draft }));
  tick();
}

/** Scene 挂载时订阅；最后一个退订时停 tick 与提示音 */
export function subscribe(listener: Listener): () => void {
  listeners.add(listener);
  if (ticker == null) ticker = timers.setInterval(tick, TICK_MS);
  let done = false;
  return () => {
    if (done) return;
    done = true;
    listeners.delete(listener);
    if (listeners.size === 0 && ticker != null) {
      timers.clearInterval(ticker);
      ticker = null;
      stopChime();
    }
  };
}

/** 取消提示：两端都用（running|paused → setting 只可能是取消） */
export function wasCancelled(next: AppState, prev: AppState): boolean {
  return (prev.timer.status === "running" || prev.timer.status === "paused") && next.timer.status === "setting";
}

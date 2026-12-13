import { Column, ProgressBar, Toast } from "@shared/ui/glasses/components";
import { formatClock, glassesState, remainingMs } from "../../state/model";
import { durationLabel, t } from "../../state/copy";
import type { AppState } from "../../state/types";
import { actionButton, expandedShell, metaText, primaryText, type Dispatch } from "./hud";

/** ambient 文案：≥1 时「剩 1 时 5 分」，≥60 秒「剩 5 分」（向上取整），<60 秒「剩 n 秒」 */
export function ambientText(state: AppState): string {
  const ms = remainingMs(state);
  if (ms >= 3_600_000) {
    const mins = Math.ceil(ms / 60_000);
    return t("run.ambient.hm", state.lang, { h: Math.floor(mins / 60), m: mins % 60 });
  }
  if (ms >= 60_000) return t("run.ambient.min", state.lang, { n: Math.ceil(ms / 60_000) });
  return t("run.ambient.sec", state.lang, { n: Math.ceil(ms / 1000) });
}

/** screen timer_run:glasses · running_expanded | running_ambient | paused */
export function renderTimerRun(state: AppState, dispatch: Dispatch): HTMLElement {
  const view = glassesState(state);
  const left = remainingMs(state);

  if (view === "running_ambient") {
    // ambient：顶中单行 Toast，中央与底部留空；任意旋钮输入只展开
    const toast = Toast({ text: ambientText(state), variant: "text", iconSrc: null });
    toast.dataset.role = "badge";
    toast.dataset.copy = left >= 3_600_000 ? "run.ambient.hm" : left >= 60_000 ? "run.ambient.min" : "run.ambient.sec";
    toast.dataset.action = "expand_view";
    toast.addEventListener("click", () => dispatch({ type: "knob_press" }));
    const wrap = Column({}, [toast]);
    wrap.style.alignItems = "center";
    wrap.style.paddingTop = "16px";
    wrap.style.height = "100%";
    wrap.style.boxSizing = "border-box";
    return wrap;
  }

  const paused = view === "paused";
  const progress = ProgressBar({ value: left / state.timer.durationMs, width: 504 });
  progress.dataset.role = "progress";

  return expandedShell(
    [
      primaryText(formatClock(left), { dim: paused }),
      paused
        ? metaText(t("run.paused", state.lang), "run.paused")
        : metaText(t("done.sub", state.lang, { d: durationLabel(state.timer.durationMs, state.lang) }), "done.sub"),
    ],
    [progress],
    paused
      ? [
          actionButton(state, dispatch, 0, "resume_timer", "run.resume"),
          actionButton(state, dispatch, 1, "cancel_timer", "run.cancel"),
        ]
      : [
          actionButton(state, dispatch, 0, "pause_timer", "run.pause"),
          actionButton(state, dispatch, 1, "cancel_timer", "run.cancel"),
        ],
  );
}

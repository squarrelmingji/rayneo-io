import { formatClock, glassesState, overdueMs } from "../../state/model";
import { durationLabel, t } from "../../state/copy";
import type { AppState } from "../../state/types";
import { actionButton, expandedShell, metaText, primaryText, type Dispatch } from "./hud";

/**
 * screen timer_done:glasses · ringing | overdue
 * ringing：提示音每约 3 秒一次，最长 60 秒（预览无声，见 style-bridge Non-1:1）；不闪烁。
 */
export function renderTimerDone(state: AppState, dispatch: Dispatch): HTMLElement {
  const overdue = glassesState(state) === "overdue";
  const title = overdue
    ? primaryText(t("done.overdue", state.lang, { t: formatClock(overdueMs(state)) }))
    : primaryText(t("done.title", state.lang));
  title.dataset.copy = overdue ? "done.overdue" : "done.title";

  return expandedShell(
    [title, metaText(t("done.sub", state.lang, { d: durationLabel(state.timer.durationMs, state.lang) }), "done.sub")],
    [],
    [
      actionButton(state, dispatch, 0, "finish_timer", "done.finish"),
      actionButton(state, dispatch, 1, "add_one_minute", "done.add1"),
    ],
  );
}

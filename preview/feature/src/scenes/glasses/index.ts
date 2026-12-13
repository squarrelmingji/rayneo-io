import { applyCanvasSize, glassesCanvas } from "@shared/devices";
import { glassesState } from "../../state/model";
import type { AppState } from "../../state/types";
import type { Dispatch } from "./hud";
import { renderTimerDone } from "./timer_done";
import { renderTimerRun } from "./timer_run";
import { renderTimerSet } from "./timer_set";

/** 按状态选屏；data-screen = {feature_id}:glasses（timer_restore 无独立屏，复用三屏） */
export function renderGlasses(root: HTMLElement, state: AppState, dispatch: Dispatch): void {
  applyCanvasSize(root, glassesCanvas.width, glassesCanvas.height);
  root.className = "hud-canvas";
  root.setAttribute("data-capture-root", "");
  const view = glassesState(state);
  const [featureId, node] =
    view === "setting"
      ? ["timer_set", renderTimerSet(state, dispatch)]
      : view === "ringing" || view === "overdue"
        ? ["timer_done", renderTimerDone(state, dispatch)]
        : ["timer_run", renderTimerRun(state, dispatch)];
  root.dataset.screen = `${featureId}:glasses`;
  root.dataset.state = view;
  root.replaceChildren(node);
}

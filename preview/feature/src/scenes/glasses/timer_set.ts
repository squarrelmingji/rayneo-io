import { Row } from "@shared/ui/glasses/components";
import { el } from "@shared/ui/glasses/dom";
import { canStep } from "../../state/model";
import { durationLabel, t } from "../../state/copy";
import type { AppState } from "../../state/types";
import { expandedShell, metaText, primaryText, type Dispatch } from "./hud";

/** screen timer_set:glasses · state setting · 单焦点（时长本身），转动改值，按下开始 */
export function renderTimerSet(state: AppState, dispatch: Dispatch): HTMLElement {
  const ms = state.glassesDraftMs;
  const arrow = (dir: 1 | -1) => {
    const on = canStep(ms, dir);
    const node = el(
      "span",
      {
        className: "hud-title",
        style: `font-size:32px;line-height:1;opacity:${on ? 1 : 0.2};cursor:pointer`,
        dataset: { role: "icon", action: dir > 0 ? "inc_duration" : "dec_duration" },
      },
      [dir > 0 ? "›" : "‹"],
    );
    node.addEventListener("click", () => dispatch({ type: "knob_step", dir }));
    return node;
  };

  const value = primaryText(durationLabel(ms, state.lang));
  value.dataset.action = "start_timer";
  value.dataset.focusIndex = "0";
  value.addEventListener("click", () => dispatch({ type: "knob_press" }));

  const picker = Row({ gap: 16 }, [arrow(-1), value, arrow(1)]);
  picker.dataset.role = "progress";

  const hint = el(
    "p",
    { className: "hud-sub", style: "font-size:16px;opacity:0.6", dataset: { role: "hint", copy: "set.hint" } },
    [t("set.hint", state.lang)],
  );

  return expandedShell(
    [metaText(t("app.title", state.lang), "app.title")],
    [picker],
    [hint],
  );
}

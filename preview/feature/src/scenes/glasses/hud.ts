import { Button, Column, Row } from "@shared/ui/glasses/components";
import { el } from "@shared/ui/glasses/dom";
import type { AppEvent } from "../../state/model";
import { t, type CopyKey } from "../../state/copy";
import type { AppState } from "../../state/types";

export type Dispatch = (event: AppEvent) => void;

/** 主信息（最大视觉对象）：Roboto Condensed 32 = 规范允许最大档 */
export function primaryText(text: string, opts: { dim?: boolean } = {}): HTMLElement {
  return el(
    "p",
    {
      className: "hud-title",
      style: `font-size:32px;line-height:1;font-weight:400;letter-spacing:-0.04em;${opts.dim ? "opacity:0.4;" : ""}`,
      dataset: { role: "primary" },
    },
    [text],
  );
}

/** 顶栏右侧次要信息：Body M 18 · secondary */
export function metaText(text: string, copyKey?: CopyKey): HTMLElement {
  return el(
    "p",
    {
      className: "hud-sub",
      style: "font-size:18px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:240px",
      dataset: { role: "meta", ...(copyKey ? { copy: copyKey } : {}) },
    },
    [text],
  );
}

/**
 * 底栏操作按钮：焦点自管。focusIndex 命中 = primary（亮描边），否则 secondary（20% 描边 / 40% 字）。
 * rapp：focusable:false + 按 focusIndex 绑定样式 State（见 rayneo-dev focus.md）。
 */
export function actionButton(
  state: AppState,
  dispatch: Dispatch,
  index: number,
  action: string,
  copyKey: CopyKey,
): HTMLElement {
  const focused = state.focusIndex === index;
  const btn = Button({ label: t(copyKey, state.lang), variant: focused ? "primary" : "secondary" });
  btn.dataset.role = "action";
  btn.dataset.action = action;
  btn.dataset.copy = copyKey;
  btn.dataset.focusIndex = String(index);
  if (focused) btn.classList.add("is-focus");
  // 鼠标点 = 把焦点移到该项再按下（仅预览便利；验收以旋钮为准）
  btn.addEventListener("click", () => {
    const delta = index - state.focusIndex;
    if (delta !== 0) dispatch({ type: "knob_step", dir: delta > 0 ? 1 : -1 });
    dispatch({ type: "knob_press" });
  });
  return btn;
}

/** expanded 三区壳：顶栏 Row(space-between) · 中区 Column(flex 1) · 底栏 Row(flex-start) */
export function expandedShell(header: HTMLElement[], mid: HTMLElement[], footer: HTMLElement[]): HTMLElement {
  const top = Row({ className: "hud-header" }, header);
  top.style.justifyContent = "space-between";
  top.style.alignItems = "flex-end";
  top.dataset.role = "nav";

  const center = Column({ gap: 8 }, mid);
  center.style.flex = "1";
  center.style.justifyContent = "center";

  const bottom = Row({ gap: 12 }, footer);
  bottom.style.justifyContent = "flex-start";

  const shell = Column({ className: "hud-safe" }, [top, center, bottom]);
  shell.style.padding = "12px 16px";
  return shell;
}

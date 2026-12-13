import { applyCanvasSize, phoneCanvas } from "@shared/devices";
import { Button, Column, NavBar, Row, StatusBar, Text } from "@shared/ui/phone/components";
import { el } from "@shared/ui/phone/dom";
import {
  formatClock,
  formatHms,
  MAX_DURATION_MS,
  overdueMs,
  phoneState,
  PRESET_LADDER_MS,
  remainingMs,
  splitHms,
} from "../../state/model";
import { durationLabel, t, type CopyKey } from "../../state/copy";
import type { AppEvent } from "../../state/model";
import type { AppState } from "../../state/types";

type Dispatch = (event: AppEvent) => void;

const DIGIT = "font-family:var(--p-font);font-variant-numeric:tabular-nums;letter-spacing:-0.02em;";

/**
 * 时/分/秒滚轮（预览示意）。guide 无滚轮积木；rapp 用 SDK `TimePicker` 或 3 个 `Wheel`
 * （visibleCount 3，loop false），见 style-bridge Non-1:1。点上/下行或滚动 = 该列 ±1。
 */
function wheelColumn(
  state: AppState,
  dispatch: Dispatch,
  unit: 0 | 1 | 2,
  labelKey: CopyKey,
): HTMLElement {
  const parts = splitHms(state.phoneDraftMs);
  const max = unit === 0 ? 99 : 59;
  const v = parts[unit];
  const wrap = (n: number) => (n < 0 ? max : n > max ? 0 : n);
  const set = (n: number) => {
    const next = [...parts];
    next[unit] = wrap(n);
    dispatch({ type: "phone_set_draft", ms: Math.min(MAX_DURATION_MS, next[0] * 3_600_000 + next[1] * 60_000 + next[2] * 1_000) });
  };
  const cell = (n: number, current: boolean) => {
    const node = el(
      "div",
      {
        style: `${DIGIT}font-size:${current ? 48 : 40}px;line-height:1.2;text-align:center;color:${current ? "var(--p-text-1)" : "var(--p-text-3)"};opacity:${current ? 1 : 0.5};cursor:pointer;font-weight:${current ? 600 : 400}`,
        dataset: current ? { role: "primary" } : { role: "secondary" },
      },
      [String(wrap(n)).padStart(2, "0")],
    );
    if (!current) node.addEventListener("click", () => set(n));
    return node;
  };
  const col = Column({ gap: 12 }, [
    el("div", { className: "ty-bl", style: "text-align:center;color:var(--p-text-3)", dataset: { role: "meta", copy: labelKey } }, [
      t(labelKey, state.lang),
    ]),
    cell(v - 1, false),
    cell(v, true),
    cell(v + 1, false),
  ]);
  col.style.width = "84px";
  col.dataset.action = "set_wheel";
  col.addEventListener("wheel", (e) => {
    e.preventDefault();
    set(v + ((e as WheelEvent).deltaY > 0 ? 1 : -1));
  });
  return col;
}

function colon(): HTMLElement {
  return el("div", { style: `${DIGIT}font-size:40px;color:var(--p-text-3);padding-top:28px` }, [":"]);
}

function action(btn: HTMLButtonElement, name: string, copyKey: CopyKey): HTMLButtonElement {
  btn.dataset.role = "action";
  btn.dataset.action = name;
  btn.dataset.copy = copyKey;
  return btn;
}

function bigClock(text: string, dim = false): HTMLElement {
  return el(
    "div",
    {
      style: `${DIGIT}font-size:56px;font-weight:600;line-height:1.1;text-align:center;color:var(--p-text-1);opacity:${dim ? 0.5 : 1}`,
      dataset: { role: "primary" },
    },
    [text],
  );
}

/** screen phone_panel:phone · setting | running | paused | done */
export function renderPhone(root: HTMLElement, state: AppState, dispatch: Dispatch): void {
  applyCanvasSize(root, phoneCanvas.width, phoneCanvas.height);
  root.className = "phone-canvas";
  root.setAttribute("data-capture-root", "");
  const view = phoneState(state);
  root.dataset.screen = "phone_panel:phone";
  root.dataset.state = view;
  const L = state.lang;

  let body: HTMLElement[];
  let footer: HTMLElement[];

  if (view === "setting") {
    const wheels = Row({ gap: 8 }, [
      wheelColumn(state, dispatch, 0, "phone.col.h"),
      colon(),
      wheelColumn(state, dispatch, 1, "phone.col.m"),
      colon(),
      wheelColumn(state, dispatch, 2, "phone.col.s"),
    ]);
    wheels.style.justifyContent = "center";
    wheels.style.alignItems = "flex-start";

    const chips = Row(
      { gap: 12, wrap: true },
      PRESET_LADDER_MS.map((ms) => {
        const on = ms === state.phoneDraftMs;
        const chip = Button({
          str: formatHms(ms),
          style: on ? "primary" : "secondary",
          size: "small",
          onClick: () => dispatch({ type: "phone_apply_preset", ms }),
        });
        chip.dataset.role = "list-item";
        chip.dataset.action = "apply_preset";
        chip.style.width = "102px";
        return chip;
      }),
    );
    chips.style.justifyContent = "center";
    chips.dataset.role = "list";

    body = [wheels, chips];
    footer = [
      action(
        Button({ str: t("phone.start", L), style: "primary", size: "large", enabled: state.phoneDraftMs > 0, onClick: () => dispatch({ type: "phone_start" }) }),
        "start_timer",
        "phone.start",
      ),
    ];
  } else if (view === "done") {
    const overdue = state.timer.status === "overdue";
    const title = Text({ str: t("phone.done.title", L), className: "ty-display" });
    title.dataset.role = "title";
    title.dataset.copy = "phone.done.title";
    const sub = overdue
      ? Text({ str: t("phone.done.overdue", L, { t: formatClock(overdueMs(state)) }), color: "warn", className: "ty-hm" })
      : Text({ str: t("done.sub", L, { d: durationLabel(state.timer.durationMs, L) }), color: "3", className: "ty-hm" });
    sub.dataset.role = "secondary";
    sub.dataset.copy = overdue ? "phone.done.overdue" : "done.sub";
    const block = Column({ gap: 12 }, [title, sub]);
    block.style.alignItems = "center";
    body = [block];
    footer = [
      action(Button({ str: t("phone.finish", L), style: "primary", size: "large", onClick: () => dispatch({ type: "finish" }) }), "finish_timer", "phone.finish"),
      action(Button({ str: t("phone.add1", L), style: "secondary", size: "large", onClick: () => dispatch({ type: "add_one_minute" }) }), "add_one_minute", "phone.add1"),
    ];
  } else {
    const paused = view === "paused";
    const sub = paused
      ? Text({ str: t("phone.paused", L), color: "3", className: "ty-hm" })
      : Text({ str: t("done.sub", L, { d: durationLabel(state.timer.durationMs, L) }), color: "3", className: "ty-hm" });
    sub.dataset.role = "secondary";
    sub.dataset.copy = paused ? "phone.paused" : "done.sub";
    const block = Column({ gap: 12 }, [bigClock(formatHms(remainingMs(state)), paused), sub]);
    block.style.alignItems = "center";
    body = [block];
    footer = paused
      ? [
          action(Button({ str: t("phone.resume", L), style: "primary", size: "large", onClick: () => dispatch({ type: "resume" }) }), "resume_timer", "phone.resume"),
          action(Button({ str: t("phone.cancel", L), style: "secondary", size: "large", onClick: () => dispatch({ type: "cancel" }) }), "cancel_timer", "phone.cancel"),
        ]
      : [
          action(Button({ str: t("phone.pause", L), style: "primary", size: "large", onClick: () => dispatch({ type: "pause" }) }), "pause_timer", "phone.pause"),
          action(Button({ str: t("phone.cancel", L), style: "secondary", size: "large", onClick: () => dispatch({ type: "cancel" }) }), "cancel_timer", "phone.cancel"),
        ];
  }

  const main = Column({ gap: 40 }, body);
  main.style.flex = "1";
  main.style.justifyContent = "center";
  main.style.alignItems = "center";
  main.style.padding = "0 var(--p-gutter)";

  const actions = Column({ gap: 12 }, footer);
  actions.style.alignItems = "center";
  actions.style.padding = "0 var(--p-gutter) 48px";

  const page = Column({}, [main, actions]);
  page.style.flex = "1";
  page.style.minHeight = "0";

  root.style.display = "flex";
  root.style.flexDirection = "column";
  root.replaceChildren(StatusBar(), NavBar({ title: t("app.title", L) }), page);
}

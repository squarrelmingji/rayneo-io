import { Column, InputEvent, KeyEvent, Row, TouchEvent, Space, Stack, Text, UIScene, appContext, type State, state, timers, type UI } from "rapp";
import {
  canStep,
  formatClock,
  glassesState,
  overdueMs,
  remainingMs,
  type AppState,
} from "../../domain/timer";
import { dispatch, getState, subscribe, tick, wasCancelled } from "../../store/app";
import { durationLabel, tx } from "../../strings";
import { G } from "../../theme";

/**
 * 眼镜端：timer_set / timer_run / timer_done 三屏 + ambient。
 * 四层常驻 Stack，只改叶子 State（opacity / 文案），不增删节点。
 * 真机限制：SDK Progress 加 trackHeight/trackColor/fillColor 会中断整屏渲染（自测 2026-12-13），进度条自绘。
 * 焦点自管：无 focusable 节点；旋钮在 onInputEvent 里转成 knob_step / knob_press。
 */

// 旋钮码未在 SDK 文档列出：兼容键名与 Android keycode，真机日志校准（architecture §11-3）
const PREV_KEYS = new Set(["ArrowLeft", "ArrowUp"]);
const NEXT_KEYS = new Set(["ArrowRight", "ArrowDown"]);
const OK_KEYS = new Set(["Enter", " ", "NumpadEnter"]);
const PREV_CODES = new Set([21, 19]); // DPAD_LEFT, DPAD_UP
const NEXT_CODES = new Set([22, 20]); // DPAD_RIGHT, DPAD_DOWN
const OK_CODES = new Set([23, 66, 160]); // DPAD_CENTER, ENTER, NUMPAD_ENTER
const DEBUG_INPUT = true; // TEMP: echo every input on the hint line to learn knob codes
const STEP_DEBOUNCE_MS = 220;
const PRESS_DEBOUNCE_MS = 280;
const NOTICE_MS = 4_000;
const INNER_W = G.w - 2 * G.padX; // 508
const BTN_W = 132;
const BTN_H = 40;

function put<T extends string | number>(s: { get(): T; set(v: T): void }, v: T): void {
  if (s.get() !== v) s.set(v);
}

function ambientText(s: AppState): string {
  const ms = remainingMs(s);
  if (ms >= 3_600_000) {
    const mins = Math.ceil(ms / 60_000);
    return tx("run_ambient_hm", { h: Math.floor(mins / 60), m: mins % 60 });
  }
  if (ms >= 60_000) return tx("run_ambient_min", { n: Math.ceil(ms / 60_000) });
  return tx("run_ambient_sec", { n: Math.ceil(ms / 1000) });
}

/** 自绘按钮：外层描边色 + padding 2 + 内层黑底；焦点 = 亮绿描边与字，否则 20% 描边 / 40% 字 */
class HudButton {
  readonly label = state("");
  readonly edge = state<number>(G.green20);
  readonly ink = state<number>(G.green40);

  setFocused(on: boolean): void {
    put(this.edge, on ? G.green : G.green20);
    put(this.ink, on ? G.green : G.green40);
  }

  view(): UI {
    return Stack({}, [
      Stack({}, [Text({ str: this.label, align: "center", gravity: "center" }).style({ width: BTN_W - 4, height: BTN_H - 4, fontSize: G.small, textColor: this.ink })])
        .style({ width: BTN_W - 4, height: BTN_H - 4, borderRadius: (BTN_H - 4) / 2, background: G.black }),
    ]).style({ width: BTN_W, height: BTN_H, borderRadius: BTN_H / 2, padding: 2, background: this.edge });
  }
}

export class GlassesScene extends UIScene {
  // 层可见性
  private readonly setLayer = state(1);
  private readonly runLayer = state(0);
  private readonly doneLayer = state(0);
  private readonly ambientLayer = state(0);
  // timer_set
  private readonly draftText = state("");
  private readonly prevColor = state<number>(G.green);
  private readonly nextColor = state<number>(G.green);
  private readonly hint = state("");
  // timer_run
  private readonly clock = state("");
  private readonly clockColor = state<number>(G.green);
  private readonly runMeta = state("");
  private readonly barW = state<number>(INNER_W); // 自绘进度条填充宽度（SDK Progress 在真机眼镜上会让整屏渲染中断）
  // timer_done
  private readonly doneTitle = state("");
  private readonly doneMeta = state("");
  // ambient
  private readonly ambient = state("");
  // 底栏两键（run 与 done 各一对，焦点 0/1）
  private readonly runBtns = [new HudButton(), new HudButton()];
  private readonly doneBtns = [new HudButton(), new HudButton()];

  private lastStepAt = 0;
  private lastPressAt = 0;
  private noticeTimer: unknown = null;
  private teardown: (() => void) | null = null;

  protected override onCreate(): void {
    super.onCreate();
    const offStore = subscribe((next, prev) => {
      if (wasCancelled(next, prev)) this.showNotice(tx("toast_cancelled"));
      this.render(next);
    });
    const offVis = appContext.onSceneVisibilityChanged((c) => {
      if (c.target !== "glasses") return;
      this.lastStepAt = 0;
      this.lastPressAt = 0;
      if (c.visible) tick(); // 回到前台按真实时间校正
    });
    let done = false;
    this.teardown = () => {
      if (done) return;
      done = true;
      offStore();
      offVis();
      if (this.noticeTimer != null) timers.clearTimeout(this.noticeTimer);
    };
    this.container.registerSceneCleanup(this.teardown);
    this.render(getState());
  }

  private showNotice(text: string): void {
    this.hint.set(text);
    if (this.noticeTimer != null) timers.clearTimeout(this.noticeTimer);
    this.noticeTimer = timers.setTimeout(() => {
      this.noticeTimer = null;
      this.hint.set(tx("set_hint"));
    }, NOTICE_MS);
  }

  /** store → 叶子 State；等值不写，BLE 只发变化 */
  private render(s: AppState): void {
    const view = glassesState(s);
    put(this.setLayer, view === "setting" ? 1 : 0);
    put(this.runLayer, view === "running_expanded" || view === "paused" ? 1 : 0);
    put(this.doneLayer, view === "ringing" || view === "overdue" ? 1 : 0);
    put(this.ambientLayer, view === "running_ambient" ? 1 : 0);

    const sub = tx("done_sub", { d: durationLabel(s.timer.durationMs) });
    if (view === "setting") {
      put(this.draftText, durationLabel(s.glassesDraftMs));
      put(this.prevColor, canStep(s.glassesDraftMs, -1) ? G.green : G.green20);
      put(this.nextColor, canStep(s.glassesDraftMs, 1) ? G.green : G.green20);
      if (this.noticeTimer == null) put(this.hint, tx("set_hint"));
    } else if (view === "running_ambient") {
      put(this.ambient, ambientText(s));
    } else if (view === "running_expanded" || view === "paused") {
      const paused = view === "paused";
      const left = Math.ceil(remainingMs(s) / 1000) * 1000; // 按整秒取值：时钟与进度条 ≤1Hz 变化
      put(this.clock, formatClock(left));
      put(this.clockColor, paused ? G.green40 : G.green);
      put(this.runMeta, paused ? tx("run_paused") : sub);
      put(this.barW, Math.round((INNER_W * left) / s.timer.durationMs));
      put(this.runBtns[0].label, tx(paused ? "run_resume" : "run_pause"));
      put(this.runBtns[1].label, tx("run_cancel"));
      this.runBtns.forEach((b, i) => b.setFocused(s.focusIndex === i));
    } else {
      put(this.doneTitle, view === "overdue" ? tx("done_overdue", { t: formatClock(overdueMs(s)) }) : tx("done_title"));
      put(this.doneMeta, sub);
      put(this.doneBtns[0].label, tx("done_finish"));
      put(this.doneBtns[1].label, tx("done_add1"));
      this.doneBtns.forEach((b, i) => b.setFocused(s.focusIndex === i));
    }
  }

  protected override onInputEvent(event: InputEvent): void {
    if (DEBUG_INPUT && event.type !== "imu") {
      const d = event instanceof KeyEvent
        ? `key ${event.code} ${event.key ?? "-"}${event.repeat ? " r" : ""}`
        : event instanceof TouchEvent
          ? `touch ${event.phase} ${Math.round(event.x)},${Math.round(event.y)}`
          : event.type;
      console.log("[glance_timer] input", d);
      this.showNotice(`IN: ${d}`);
    }
    if (!(event instanceof KeyEvent) || event.repeat) return super.onInputEvent(event);
    const key = event.key ?? "";
    const now = Date.now();
    const dir = PREV_KEYS.has(key) || PREV_CODES.has(event.code) ? -1 : NEXT_KEYS.has(key) || NEXT_CODES.has(event.code) ? 1 : 0;
    if (dir !== 0) {
      if (now - this.lastStepAt < STEP_DEBOUNCE_MS) return;
      this.lastStepAt = now;
      dispatch({ type: "knob_step", dir });
      return;
    }
    if (OK_KEYS.has(key) || OK_CODES.has(event.code)) {
      if (now - this.lastPressAt < PRESS_DEBOUNCE_MS) return;
      this.lastPressAt = now;
      dispatch({ type: "knob_press" });
      return;
    }
    console.log("[glance_timer] unhandled key", event.code, key); // 真机校准旋钮码用
    super.onInputEvent(event); // back / 长按 / 未知键交还宿主
  }

  /** expanded 三区壳：顶栏 between · 中区居中 · 底栏左起 */
  private shell(header: () => UI, mid: () => UI, footer: () => UI, opacity: State<number>): UI {
    return Column({ justify: "between" }, [header(), mid(), footer()]).style({
      width: G.w,
      height: G.h,
      padding: { left: G.padX, right: G.padX, top: G.padY, bottom: G.padY },
      opacity,
    });
  }

  protected override buildContent(): UI {
    const meta = (str: State<string>) =>
      Text({ str, align: "end" }).style({ width: 240, height: 24, fontSize: G.meta, textColor: G.green40 });
    const big = (str: State<string>, color: number | State<number> = G.green) =>
      Text({ str }).style({ width: 260, height: 38, fontSize: G.primary, textColor: color });

    const setView = () => this.shell(
      () => Row({ justify: "between", align: "end" }, [Space(1), Text({ str: tx("app_title"), align: "end" }).style({ width: 240, height: 24, fontSize: G.meta, textColor: G.green40 })]).style({ width: INNER_W, height: 38 }),
      () => Row({ justify: "center", align: "center" }, [
        Text({ str: "<" }).style({ width: 24, height: 38, fontSize: G.primary, textColor: this.prevColor }),
        Space(16),
        Text({ str: this.draftText, align: "center" }).style({ width: 200, height: 38, fontSize: G.primary, textColor: G.green }),
        Space(16),
        Text({ str: ">" }).style({ width: 24, height: 38, fontSize: G.primary, textColor: this.nextColor }),
      ]).style({ width: INNER_W, height: 60 }),
      () => Row({}, [Text({ str: this.hint }).style({ width: INNER_W, height: 22, fontSize: G.small, textColor: G.green40 })]).style({ width: INNER_W, height: BTN_H }),
      this.setLayer);

    const runView = () => this.shell(
      () => Row({ justify: "between", align: "end" }, [big(this.clock, this.clockColor), meta(this.runMeta)]).style({ width: INNER_W, height: 38 }),
      () => Stack({ gravity: "topStart" }, [Column({}, []).style({ width: this.barW, height: 4, background: G.green })]).style({ width: INNER_W, height: 4, background: G.green20 }),
      () => Row({}, [this.runBtns[0].view(), Space(12), this.runBtns[1].view()]).style({ width: INNER_W, height: BTN_H }),
      this.runLayer);

    const doneView = () => this.shell(
      () => Row({ justify: "between", align: "end" }, [big(this.doneTitle), meta(this.doneMeta)]).style({ width: INNER_W, height: 38 }),
      () => Space(1),
      () => Row({}, [this.doneBtns[0].view(), Space(12), this.doneBtns[1].view()]).style({ width: INNER_W, height: BTN_H }),
      this.doneLayer);

    // ambient：顶中单行胶囊，中央与底部留空
    const ambientView = () => Column({ align: "center" }, [
      Space(16),
      Stack({}, [Text({ str: this.ambient, align: "center", gravity: "center" }).style({ width: 196, height: 36, fontSize: G.meta, textColor: G.green })])
        .style({ width: 200, height: 40, borderRadius: 20, padding: 2, background: G.green20 }),
    ]).style({ width: G.w, height: G.h, opacity: this.ambientLayer });

    return Stack({ gravity: "topStart" }, [setView(), runView(), doneView(), ambientView()])
      .style({ width: G.w, height: G.h, background: G.black })
      .onDispose(() => this.teardown?.());
  }
}

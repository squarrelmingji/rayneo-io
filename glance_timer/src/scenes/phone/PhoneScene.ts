import { Button, Column, Dimension, ForEach, Row, Space, Text, Toast, UIScene, WheelPicker, appContext, type State, phoneShell, state, type UI } from "rapp";
import {
  MAX_DURATION_MS,
  PRESET_LADDER_MS,
  formatClock,
  formatHms,
  overdueMs,
  phoneState,
  remainingMs,
  splitHms,
  type AppState,
} from "../../domain/timer";
import { dispatch, getState, subscribe, tick, wasCancelled } from "../../store/app";
import { durationLabel, tx } from "../../strings";
import { P } from "../../theme";

/**
 * 手机端 phone_panel：setting（时/分/秒滚轮 + 预设 chip + 开始）与 active（running | paused | done 共用一页）。
 * 根 ForEach key 只有路由（setting | active）；数值全走叶子 State，不整页重建。
 */
type Route = "setting" | "active";

const pad2 = (n: number) => String(n).padStart(2, "0");
const wheelItems = (max: number) => Array.from({ length: max + 1 }, (_, v) => ({ value: v, label: pad2(v) }));
const H_ITEMS = wheelItems(99);
const MS_ITEMS = wheelItems(59);

function put<T extends string | number | boolean>(s: { get(): T; set(v: T): void }, v: T): void {
  if (s.get() !== v) s.set(v);
}

export class PhoneScene extends UIScene {
  private readonly route = state<Route>(["setting"]);
  // setting
  private readonly hours = state(0);
  private readonly minutes = state(5);
  private readonly seconds = state(0);
  private readonly startDisabled = state(false);
  private readonly chipBg = PRESET_LADDER_MS.map(() => state<number>(P.surface));
  // active
  private readonly big = state("");
  private readonly bigColor = state<number>(P.text1);
  private readonly sub = state("");
  private readonly subColor = state<number>(P.text3);
  private readonly primaryLabel = state("");
  private readonly secondaryLabel = state("");

  private teardown: (() => void) | null = null;
  /** render 改滚轮时屏蔽 onWheel，避免逐列写入时把中间值当草稿回写 */
  private syncing = false;

  protected override onCreate(): void {
    super.onCreate();
    phoneShell.setPage(tx("app_title"), false).catch(() => {});
    const offStore = subscribe((next, prev) => {
      if (wasCancelled(next, prev)) {
        try {
          Toast.show(tx("toast_cancelled"));
        } catch {
          /* Toast 不保证送达 */
        }
      }
      this.render(next);
    });
    const offVis = appContext.onSceneVisibilityChanged((c) => {
      if (c.target === "phone" && c.visible) tick();
    });
    // 滚轮 → 草稿；等值跳过，避免 store ↔ 滚轮回环
    const onWheel = () => {
      if (this.syncing) return;
      const ms = Math.min(MAX_DURATION_MS, this.hours.get() * 3_600_000 + this.minutes.get() * 60_000 + this.seconds.get() * 1_000);
      if (ms !== getState().phoneDraftMs) dispatch({ type: "phone_set_draft", ms });
    };
    const offWheels = [this.hours, this.minutes, this.seconds].map((s) => s.subscribe(onWheel));
    let done = false;
    this.teardown = () => {
      if (done) return;
      done = true;
      offStore();
      offVis();
      offWheels.forEach((off) => off());
    };
    this.container.registerSceneCleanup(this.teardown);
    this.render(getState());
  }

  private render(s: AppState): void {
    const view = phoneState(s);
    const route: Route = view === "setting" ? "setting" : "active";
    if (this.route.get()[0] !== route) this.route.set([route]);

    if (view === "setting") {
      const [h, m, sec] = splitHms(s.phoneDraftMs);
      this.syncing = true;
      try {
        put(this.hours, h);
        put(this.minutes, m);
        put(this.seconds, sec);
      } finally {
        this.syncing = false;
      }
      put(this.startDisabled, s.phoneDraftMs <= 0);
      PRESET_LADDER_MS.forEach((ms, i) => put(this.chipBg[i], ms === s.phoneDraftMs ? P.accent : P.surface));
      return;
    }
    const sub = tx("done_sub", { d: durationLabel(s.timer.durationMs) });
    if (view === "done") {
      const overdue = s.timer.status === "overdue";
      put(this.big, tx("phone_done_title"));
      put(this.bigColor, P.text1);
      put(this.sub, overdue ? tx("phone_done_overdue", { t: formatClock(overdueMs(s)) }) : sub);
      put(this.subColor, overdue ? P.warn : P.text3);
      put(this.primaryLabel, tx("phone_finish"));
      put(this.secondaryLabel, tx("phone_add1"));
    } else {
      const paused = view === "paused";
      put(this.big, formatHms(remainingMs(s)));
      put(this.bigColor, paused ? P.text3 : P.text1);
      put(this.sub, paused ? tx("phone_paused") : sub);
      put(this.subColor, P.text3);
      put(this.primaryLabel, tx(paused ? "phone_resume" : "phone_pause"));
      put(this.secondaryLabel, tx("phone_cancel"));
    }
  }

  private onPrimary(): void {
    const view = phoneState(getState());
    dispatch({ type: view === "running" ? "pause" : view === "paused" ? "resume" : "finish" });
  }

  private onSecondary(): void {
    dispatch({ type: phoneState(getState()) === "done" ? "add_one_minute" : "cancel" });
  }

  private wheel(labelRes: string, items: typeof H_ITEMS, bind: State<number>): UI {
    return Column({ align: "center" }, [
      Text({ res: labelRes, align: "center" }).style({ width: 84, height: 22, fontSize: 15, textColor: P.text3 }),
      Space(12),
      WheelPicker({ items, bind, visibleCount: 3 }).style({ width: 84, height: 168, fontSize: 40, textColor: P.text1 }),
    ]);
  }

  private chip(i: number): UI {
    const ms = PRESET_LADDER_MS[i];
    return Text({ str: formatHms(ms), align: "center", gravity: "center" })
      .style({ width: 102, height: 36, borderRadius: 18, fontSize: 15, textColor: P.text1, background: this.chipBg[i] })
      .onClick(() => dispatch({ type: "phone_apply_preset", ms }));
  }

  private settingView(): UI {
    const colon = () => Text({ str: ":", align: "center" }).style({ width: 16, height: 48, fontSize: 40, textColor: P.text3 });
    return Column({ justify: "between", align: "center" }, [
      Space(24),
      Row({ justify: "center", align: "center" }, [
        this.wheel("@strings/phone_col_h", H_ITEMS, this.hours),
        colon(),
        this.wheel("@strings/phone_col_m", MS_ITEMS, this.minutes),
        colon(),
        this.wheel("@strings/phone_col_s", MS_ITEMS, this.seconds),
      ]),
      Column({ align: "center" }, [
        Row({ justify: "center" }, [this.chip(0), Space(12), this.chip(1), Space(12), this.chip(2)]),
        Space(12),
        Row({ justify: "center" }, [this.chip(3), Space(12), this.chip(4), Space(12), this.chip(5)]),
      ]),
      Button({ labelRes: "@strings/phone_start", disabled: this.startDisabled })
        .design({ kind: "primary" })
        .style({ width: Dimension.percent(1), height: 52, borderRadius: 26 })
        .onClick(() => dispatch({ type: "phone_start" })),
    ]).style({ width: Dimension.percent(1), height: Dimension.percent(1), padding: { left: 16, right: 16, top: 0, bottom: 48 } });
  }

  private activeView(): UI {
    return Column({ justify: "between", align: "center" }, [
      Space(1),
      Column({ align: "center" }, [
        Text({ str: this.big, align: "center", maxLines: 1 }).style({ width: Dimension.percent(1), height: 68, fontSize: 56, textColor: this.bigColor }),
        Space(12),
        Text({ str: this.sub, align: "center", maxLines: 1 }).style({ width: Dimension.percent(1), height: 24, fontSize: 17, textColor: this.subColor }),
      ]).style({ width: Dimension.percent(1) }),
      Column({}, [
        Button({ label: this.primaryLabel })
          .design({ kind: "primary" })
          .style({ width: Dimension.percent(1), height: 52, borderRadius: 26 })
          .onClick(() => this.onPrimary()),
        Space(12),
        Button({ label: this.secondaryLabel })
          .design({ kind: "secondary" })
          .style({ width: Dimension.percent(1), height: 52, borderRadius: 26 })
          .onClick(() => this.onSecondary()),
      ]).style({ width: Dimension.percent(1) }),
    ]).style({ width: Dimension.percent(1), height: Dimension.percent(1), padding: { left: 16, right: 16, top: 0, bottom: 48 } });
  }

  protected override buildContent(): UI {
    return Column({}, [
      ForEach(
        this.route,
        (r) => {
          if (r === "setting") this.settingView();
          else this.activeView();
        },
        (r) => r,
      ),
    ])
      .style({ width: Dimension.percent(1), height: Dimension.percent(1), background: P.bg })
      .onDispose(() => this.teardown?.());
  }
}

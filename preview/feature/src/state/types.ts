/**
 * 状态字面量与 需求文档/glance_timer/features.md 一致。
 * Timer 是两端共享实体（rapp 里放 store）；ui 字段各端自有。
 */
export type Lang = "zh" | "en";

/** 共享计时状态（features: timer.status） */
export type TimerStatus = "setting" | "running" | "paused" | "ringing" | "overdue";

/** 镜上屏状态（features 全局状态机） */
export type GlassesStateName =
  | "setting"
  | "running_expanded"
  | "running_ambient"
  | "paused"
  | "ringing"
  | "overdue";

/** 手机屏视图（features screen:phone_panel:phone） */
export type PhoneStateName = "setting" | "running" | "paused" | "done";

export type Timer = {
  status: TimerStatus;
  /** 本次计时总时长 */
  durationMs: number;
  /** running / ringing / overdue 有效 */
  endAt: number | null;
  /** paused 有效 */
  remainingMs: number | null;
  /** 下次打开预选；每次开始时写 */
  lastDurationMs: number;
};

export type AppState = {
  timer: Timer;
  /** 当前时间（tick 推进；截图态冻结） */
  now: number;
  lang: Lang;
  /** 镜上自管焦点 */
  focusIndex: number;
  /** 镜上：running 时是否已收起为 ambient */
  collapsed: boolean;
  /** 镜上：最后一次旋钮输入（5 秒无操作收起） */
  lastInputAt: number;
  /** 镜上选时长页当前值（未开始） */
  glassesDraftMs: number;
  /** 手机滚轮当前值（未开始） */
  phoneDraftMs: number;
};

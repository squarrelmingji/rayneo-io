import type { Lang } from "./types";

/** 全部用户可见文案；key 与 features.md 文案表一致，供 rapp res/strings 迁移。{n}{h}{m}{d}{t} 为占位。 */
export const copy = {
  "app.title": { zh: "抬头计时", en: "Glance Timer" },
  "set.hint": { zh: "转动调整 · 按下开始", en: "Turn to adjust · Press to start" },
  "set.unit.min": { zh: "分钟", en: "min" },
  "run.pause": { zh: "暂停", en: "Pause" },
  "run.cancel": { zh: "取消", en: "Cancel" },
  "run.resume": { zh: "继续", en: "Resume" },
  "run.paused": { zh: "已暂停", en: "Paused" },
  "run.ambient.min": { zh: "剩 {n} 分", en: "{n} min left" },
  "run.ambient.sec": { zh: "剩 {n} 秒", en: "{n} s left" },
  "run.ambient.hm": { zh: "剩 {h} 时 {m} 分", en: "{h} h {m} min left" },
  "toast.cancelled": { zh: "已取消", en: "Cancelled" },
  "done.title": { zh: "时间到", en: "Time's up" },
  "done.sub": { zh: "{d}计时", en: "{d} timer" },
  "done.overdue": { zh: "已超时 {t}", en: "Over by {t}" },
  "done.finish": { zh: "完成", en: "Done" },
  "done.add1": { zh: "+1 分钟", en: "+1 min" },
  "phone.col.h": { zh: "时", en: "Hours" },
  "phone.col.m": { zh: "分", en: "Minutes" },
  "phone.col.s": { zh: "秒", en: "Seconds" },
  "phone.start": { zh: "开始", en: "Start" },
  "phone.pause": { zh: "暂停", en: "Pause" },
  "phone.resume": { zh: "继续", en: "Resume" },
  "phone.cancel": { zh: "取消", en: "Cancel" },
  "phone.paused": { zh: "已暂停", en: "Paused" },
  "phone.done.title": { zh: "时间到", en: "Time's up" },
  "phone.done.overdue": { zh: "已超时 {t}", en: "Over by {t}" },
  "phone.finish": { zh: "完成", en: "Done" },
  "phone.add1": { zh: "+1 分钟", en: "+1 min" },
} as const;

export type CopyKey = keyof typeof copy;

export function t(key: CopyKey, lang: Lang, vars: Record<string, string | number> = {}): string {
  return copy[key][lang].replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
}

/** 「5 分钟」/「5 min」；非整分钟用 m:ss（手机设的时长） */
export function durationLabel(ms: number, lang: Lang): string {
  if (ms % 60_000 === 0 && ms < 3_600_000) return `${ms / 60_000} ${t("set.unit.min", lang)}`;
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(s)}` : `${m}:${p(s)}`;
}

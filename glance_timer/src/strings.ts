import { resources } from "rapp";
import { MIN } from "./domain/timer";

/** 读 res/strings（系统语言，缺译回落 en-US）；SDK 无占位符，手动替换 {x}。 */
export function tx(key: string, vars: Record<string, string | number> = {}): string {
  return resources.getString(`@strings/${key}`).replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** 「5 分钟」/「5 min」；非整分钟或 ≥1 小时用 (h:)m:ss（手机设的时长） */
export function durationLabel(ms: number): string {
  if (ms % MIN === 0 && ms < 60 * MIN) return `${ms / MIN} ${tx("set_unit_min")}`;
  const total = Math.round(ms / 1000);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const p = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${p(m)}:${p(total % 60)}` : `${m}:${p(total % 60)}`;
}

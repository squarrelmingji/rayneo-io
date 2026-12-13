import { storage } from "rapp";
import { MAX_DURATION_MS, type Timer, type TimerStatus } from "../domain/timer";

/** 唯一碰 storage 的地方。单键 JSON，< 1 KiB。 */
const KEY = "timer.v1";
const STATUSES: readonly TimerStatus[] = ["setting", "running", "paused", "ringing", "overdue"];
let lastSaved = "";

const isNum = (v: unknown): v is number => typeof v === "number" && Number.isFinite(v);
const isDuration = (v: unknown): v is number => isNum(v) && v > 0 && v <= MAX_DURATION_MS;

/** 坏数据 / 读失败 → null（调用方回 setting，不弹错） */
export function parseTimer(raw: unknown): Timer | null {
  if (!raw || typeof raw !== "object") return null;
  const t = raw as Record<string, unknown>;
  if (!STATUSES.includes(t.status as TimerStatus) || !isDuration(t.durationMs) || !isDuration(t.lastDurationMs)) return null;
  const status = t.status as TimerStatus;
  const endAt = isNum(t.endAt) ? t.endAt : null;
  const remainingMs = isNum(t.remainingMs) ? Math.min(t.remainingMs, t.durationMs) : null;
  if (status === "paused" && remainingMs == null) return null;
  if ((status === "running" || status === "ringing" || status === "overdue") && endAt == null) return null;
  return { status, durationMs: t.durationMs, endAt, remainingMs, lastDurationMs: t.lastDurationMs };
}

export async function loadTimer(): Promise<Timer | null> {
  try {
    const timer = parseTimer(await storage.get(KEY));
    if (timer) lastSaved = JSON.stringify(timer);
    return timer;
  } catch {
    return null;
  }
}

/** fire-and-forget；同内容不重写；配额 / 序列化失败只记日志 */
export function saveTimer(timer: Timer): void {
  const json = JSON.stringify(timer);
  if (json === lastSaved) return;
  lastSaved = json;
  storage.set(KEY, { ...timer }).catch((e: unknown) => {
    lastSaved = "";
    console.warn("[glance_timer] save failed", e);
  });
}

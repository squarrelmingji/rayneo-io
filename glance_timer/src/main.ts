import { appContext } from "rapp";
import { loadTimer } from "./repo/timerRepo";
import { hydrate } from "./store/app";
import { GlassesScene } from "./scenes/glasses/GlassesScene";
import { PhoneScene } from "./scenes/phone/PhoneScene";

const LOAD_TIMEOUT_MS = 800;

export async function main(_argv: string[]) {
  // 读不到 / 太慢就从设置页开始，别让空白屏等存储
  const timer = await Promise.race([loadTimer(), new Promise<null>((r) => setTimeout(() => r(null), LOAD_TIMEOUT_MS))]);
  hydrate(timer);
  const results = await Promise.allSettled([
    appContext.runScene(GlassesScene, { on: "glasses" }),
    appContext.runScene(PhoneScene, { on: "phone" }),
  ]);
  for (const r of results) if (r.status === "rejected") console.warn("[glance_timer] scene failed", r.reason);
}

import { audioPlayback, timers } from "rapp";

/**
 * 到点提示音：每约 3 秒一声，直到 stop。当前宿主只有手机扬声器（眼镜音频未接通，见 SDK 文档）。
 * 失败一律静默（UNSUPPORTED / NO_DEVICE / BUSY…），画面提醒不受影响。
 */
const EVERY_MS = 3_000;
let loop: unknown = null;
let requestId: string | null = null;

function play(): void {
  audioPlayback
    .playResource({ resId: "@chime.wav", targets: ["phone"], conflict: "interrupt", onTargetLoss: "stopAll" })
    .then((r) => {
      requestId = r.requestId;
    })
    .catch(() => {});
}

export function startChime(): void {
  if (loop != null) return;
  play();
  loop = timers.setInterval(play, EVERY_MS);
}

export function stopChime(): void {
  if (loop == null) return;
  timers.clearInterval(loop);
  loop = null;
  if (requestId) audioPlayback.stop(requestId).catch(() => {});
  requestId = null;
}

// 领域自检：node test/timer.test.ts（Node ≥22.18 原生剥类型）
import assert from "node:assert/strict";
import { applyEvent, createState, glassesState, phoneState, stepDuration, MIN, type AppState } from "../src/domain/timer.ts";

let s: AppState = createState({}, 0);
const ev = (e: Parameters<typeof applyEvent>[1]) => (s = applyEvent(s, e));

// 阶梯：5 → 左3 = 1，再左停在 1；右 = 2
for (let i = 0; i < 4; i++) ev({ type: "knob_step", dir: -1 });
assert.equal(s.glassesDraftMs, 1 * MIN);
ev({ type: "knob_step", dir: 1 });
assert.equal(s.glassesDraftMs, 2 * MIN);
assert.equal(stepDuration(15 * MIN, 1), 15 * MIN);
assert.equal(stepDuration(7.5 * MIN, 1), 10 * MIN);
assert.equal(stepDuration(7.5 * MIN, -1), 5 * MIN);

// 开始 → 5 秒无操作收起 → 剩 ≤10 秒强制展开
ev({ type: "knob_press" });
assert.equal(glassesState(s), "running_expanded");
ev({ type: "tick", now: 5_000 });
assert.equal(glassesState(s), "running_ambient");
ev({ type: "knob_press" }); // ambient 按下只展开，不暂停
assert.equal(glassesState(s), "running_expanded");
ev({ type: "tick", now: 2 * MIN - 9_000 });
assert.equal(s.collapsed, true);
assert.equal(glassesState(s), "running_expanded");

// 到点 → ringing → 60 秒后 overdue；+1 分钟不改 lastDurationMs
ev({ type: "tick", now: 2 * MIN });
assert.equal(s.timer.status, "ringing");
assert.equal(phoneState(s), "done");
ev({ type: "tick", now: 3 * MIN });
assert.equal(s.timer.status, "overdue");
ev({ type: "knob_step", dir: 1 });
ev({ type: "knob_press" }); // focus 1 = +1 分钟
assert.equal(s.timer.status, "running");
assert.equal(s.timer.durationMs, MIN);
assert.equal(s.timer.lastDurationMs, 2 * MIN);

// 暂停/继续/取消回设置页，预选上次时长
ev({ type: "pause" });
assert.equal(s.timer.status, "paused");
ev({ type: "resume" });
ev({ type: "cancel" });
assert.equal(s.timer.status, "setting");
assert.equal(s.glassesDraftMs, 2 * MIN);

// 手机：0 不能开始；非法源状态 no-op
ev({ type: "phone_set_draft", ms: 0 });
ev({ type: "phone_start" });
assert.equal(s.timer.status, "setting");
const before = s;
ev({ type: "finish" });
assert.equal(s, before);
// 重开恢复：早已过点 → 直接 overdue
const restored = applyEvent(createState({ timer: { status: "running", durationMs: MIN, endAt: 0, remainingMs: null, lastDurationMs: MIN } }, 0), { type: "tick", now: 5 * MIN });
assert.equal(restored.timer.status, "overdue");
console.log("timer domain ok");

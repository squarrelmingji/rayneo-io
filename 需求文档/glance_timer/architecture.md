# 抬头计时 / Glance Timer · 技术架构设计（复杂档：双端协作）

档位：**复杂**（双端协作）。无云、无账号 → §5 服务端「本期无」。
需求：`features.md`（同目录）。设计：`preview/feature/style-bridge.md` + `preview/feature/src/state/*`。
arch_review: pending（Ming 外出，授权先做；回来审）。

## 0. 环境与版本

- SDK：`@rayneo/rapp-packs` **1.0.0**（精确锁定；Core 1.0.0 / apiLevel 1）。
- Node：22.23.3（engines `^22.18.0 || >=24.11.0`）。
- 能力（均在 `node_modules/@rayneo/rapp-packs/api/index.d.ts` 核对）：`UIScene`、`appContext.runScene` / `onSceneVisibilityChanged`、`state`、`storage`、`timers.setTimeout`、`audioPlayback`、`resources.getString`、`Toast`、`Wheel`（手机）。
- `manifest.permissions`：`[]`。
  - `storage`：普通 KV，无需授权。
  - `audioPlayback.playResource`（包内提示音 `res/chime.wav`）：无需权限（SDK permission 表无此项；`rapp lint` 无缺项）。
  - P1 `voice_start` 才需 `microphone`，本期不用。
- `networkHosts`：无（不联网）。

## 1. 需求与验收

见 `features.md` 功能表（P0：timer_set、timer_run、timer_done、timer_restore、phone_panel）。非目标：多计时器、秒表、闹钟、历史、云同步、退出后后台提醒、Widget。

## 2. 交付形态

- 双端协作：眼镜可独立完成全流程（旋钮）；手机提供任意时长滚轮与同一计时的控制。
- `manifest.scenes`：`{ "glasses": "always", "phone": "flexible" }`。
  - glasses `always`：核心价值在眼镜；无眼镜时宿主拒绝启动（features 已写明）。
  - phone `flexible` + `runScene(PhoneScene, {on:'phone'})`：自定义手机页。
- 入口：`Promise.allSettled([runScene(GlassesScene), runScene(PhoneScene, {on:'phone'})])`，单端失败不堵另一端。

## 3. 数据归属

| 数据项 | 内存 | 本地 storage | 云端 | 理由 |
|--------|------|--------------|------|------|
| `timer`（status / durationMs / endAt / remainingMs / lastDurationMs） | ✓ store | ✓ 键 `timer.v1`，每次状态转移写 | 本期无 | 重开恢复（timer_restore）；单键 JSON < 200 B |
| `now`（时钟） | ✓ | — | — | 派生显示用，tick 推进 |
| 镜上 `focusIndex` / `collapsed` / `lastInputAt` / `glassesDraftMs` | ✓ | — | — | 只服务当前屏 |
| 手机 `phoneDraftMs` | ✓ | — | — | 只服务当前屏；开始时才写 lastDurationMs |
| `PRESET_LADDER_MS` | 常量 | — | — | 后续可编辑时再进 storage |

KV 总用量 ≈ 1 键 / < 1 KiB，远低于 128 KiB / 256 键。

## 4. 身份与认证

none。无账号、无凭据、源码无密钥。

## 5. 服务端

本期无。

## 6. 客户端分层

```text
src/
  main.ts                 allSettled 双端 runScene；hydrate 后再起 tick
  theme.ts                镜上 #44FF66 + alpha 档、字号；手机 token（自 style-bridge）
  domain/timer.ts         纯函数：applyEvent 转移表、stepDuration、glassesState/phoneState、format*（自 preview model.ts，事件名不变）
  store/app.ts            单一 AppState（state<AppState>）+ dispatch；订阅者 = 两个 Scene；写入后通知 repo 持久化
  repo/timerRepo.ts       唯一碰 storage：load()（校验 schema，坏数据回 setting）、save(timer)（去重、catch 配额错误）
  audio/chime.ts          到点提示音：capabilities → glasses→phone→静默；请求句柄可取消
  scenes/glasses/GlassesScene.ts   旋钮输入 → dispatch；按 glassesState 选三屏子树
  scenes/phone/PhoneScene.ts       触控 → dispatch；setting/running/paused/done
```

- Scene 不碰 storage / audio 细节，只调 store.dispatch；store 在状态变化后调 `repo.save` 与 `chime`。
- 导航：每端单 Scene，屏切换 = 状态驱动的条件子树（不用 Navigation 栈）。
- 手机页由宿主顶栏承载标题（`phoneShell.setPage(title, false)`，首页不可返回 → 交还宿主退出），不自绘 NavBar。

## 7. 双端分工

| 功能 | 输入端 | 显示端 | 状态所有者 |
|------|--------|--------|-----------|
| 选时长（阶梯） | 眼镜旋钮 | 眼镜 | store.glassesDraftMs（仅镜上） |
| 选时长（任意） | 手机滚轮 / chip | 手机 | store.phoneDraftMs（仅手机） |
| 开始/暂停/继续/取消/完成/+1 分钟 | 两端 | 两端 | store.timer（共享，最后写入为准） |
| 到点提醒 | 自动 | 两端画面 + 提示音 | store.timer.status = ringing |

- JS 只在 Leader（手机）跑一份；两 Scene 订阅同一 store → 操作后同帧反映到另一端。
- 隐藏 / 断线：不重跑 main；Scene 可见性恢复（`onSceneVisibilityChanged` visible）时立即 tick 一次，按真实时间校正（可能直接进入 ringing / overdue）。
- 降级：眼镜断线时手机页继续可用（store 仍在）；眼镜重连后读同一 store。无眼镜冷启动由宿主拒绝（glasses always）。

## 8. 实时与通知

- 无网络、无推送。
- 刷新：单个递归 `setTimeout` 驱动 tick：running 时 250 ms（对齐整秒变化才写 UI State，等值去重），ambient ≥60 s 时实际只每分钟改字；setting/paused/overdue≥1h 降频 1 s。场景都不可见时停表，可见时恢复。
- 应用退出后：无系统后台唤醒（SDK 明示），不提醒；重开由 timer_restore 补显示。

## 9. 可靠性

- 时间一律 `endAt - Date.now()`；tick 只推进 `now`，不累加。时钟回拨：remaining 夹到 [0, durationMs]。
- 状态转移幂等：重复按键在非法源状态下是 no-op（domain 已守卫）。
- storage 写：fire-and-forget + catch；去重（同 JSON 不重写）。读：schema 校验失败 → setting，不弹错。
- 提示音：每次 ringing 进入时启动，离开 ringing（完成/+1/超时 60 s/卸载）立即 stop；失败静默。
- 镜上按键防抖：方向 220 ms、确认 280 ms 分开；忽略 `repeat`；back/长按/未知键交还 `super.onInputEvent`。
- 清理：每个 Scene 一个幂等 `teardown()` 同时挂 `this.container.registerSceneCleanup` 与根 UI `.onDispose`：取消 store 订阅、可见性监听；store 级 tick 计时器与提示音按活跃 Scene 引用计数，归零即停。
- 镜上无 >8 s 的等待态。

## 10. 限额与能力核对

| 项 | 本应用 | 限额 |
|----|--------|------|
| KV | 1 键 < 1 KiB | 128 KiB / 256 键 |
| 镜上字号 | 16–32 | ≥16、允许集 ≤32 |
| 镜上颜色 | #44FF66 × 100/40/20% | 单绿 |
| 镜上刷新 | ≤ 1 Hz 有效变化 | BLE 友好；无 Lottie / SVG / 逐字流式 |
| 包体 | < 100 KiB 代码 + 1 个短提示音 | rpk ≤ 100 MiB，main.js ≤ 2 MiB |
| 图标 | `res/app_icon.png` 60×60 白色单色（BLE 不支持 SVG） | 正式图标由 rayneo-ops 产出 |

## 11. 风险与待验证

0. SDK `Progress` 带 trackHeight/trackColor/fillColor 会让真机眼镜整屏渲染中断（自测 2026-12-13）；进度条已自绘。
1. 眼镜 Scene 隐藏（回 Launcher）但应用未退出时，`setTimeout` 是否继续、到点能否提醒（features 待验证 1）。模拟器 / 真机测。
2. 提示音：SDK 1.0.0 宿主只接通手机扬声器，眼镜音频未接通 → 本期只播手机（WAV）。眼镜接通后改 `targets`。
3. 旋钮码（真机实测 2026-12-13）：39 = 加长，37 = 缩短，按下 13（DOM keyCode；方向经 Ming 真机确认）。已落 GlassesScene。
4. 手机滚轮：SDK `Wheel` 的触摸手感（固定行高吸附、无惯性）是否可接受。
5. 提示音素材：本期用代码生成的短正弦 WAV（自制，无版权问题）。
6. 本机无 Linux 模拟器：运行验证在 Windows 模拟器或真机做；本次交付层级 = 静态构建 + 逻辑单测。

## 12. 迭代计划

- MVP（本期）：P0 五项，开发签名 .rpk 本地导入。
- 下一步：rayneo-debug 审查 → rayneo-ops 出图标/截图 → release 签名 → rayneo-export。
- 后续：voice_start（microphone）、手机编辑预设、可选 phone-only（glasses flexible）。

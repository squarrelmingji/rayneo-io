# style-bridge · glance_timer（抬头计时 / Glance Timer）

契约：`.claude/skills/rayneo-design/references/preview-for-dev.md`。PRD：`需求文档/glance_timer/features.md`。

## Preview 入口（分端，无双画布联动）

- 目录：`feature/index.html`
- 镜上：`feature/glasses.html`（`src/glasses-main.ts`）· 键盘模拟旋钮：← / → 转一格，Enter / 空格 按下
- 手机：`feature/phone.html`（`src/phone-main.ts`）
- 冻结态：`?state=<名>&lang=zh|en`（不 tick，样例 5 分钟计时 / 剩 3:42 / 超时 1:23）
  - 镜上：`setting` `running_expanded` `running_ambient` `paused` `ringing` `overdue`
  - 手机：`setting` `running` `paused` `done`

## Screens

| screen | file | states | capture `--feature` |
|--------|------|--------|---------------------|
| timer_set:glasses | src/scenes/glasses/timer_set.ts | setting | timer_set |
| timer_run:glasses | src/scenes/glasses/timer_run.ts | running_expanded, running_ambient, paused | timer_run |
| timer_done:glasses | src/scenes/glasses/timer_done.ts | ringing, overdue | timer_done |
| phone_panel:phone | src/scenes/phone/phone_panel.ts | setting, running, paused, done | phone_panel |

`timer_restore` 无独立屏：`app_open` 按存储决定进入上面哪一屏。选屏逻辑：`src/scenes/glasses/index.ts`。

## Tokens → theme

| CSS 变量 / 值 | 用途 | rapp |
|---------------|------|------|
| `--g-primary` #44FF66 | 镜上主文字、焦点按钮描边 | 唯一发光色 |
| `--g-secondary` 50% · 0.4 · `--g-outline` 20% | meta、失焦按钮字 / 描边、暂停数字（opacity 0.4） | 透明度档 100/40/20 |
| 镜上主信息 32px Roboto Condensed（-4% 字距） | 剩余时间 / 时长 / 时间到 | 规范允许最大档 32 |
| 镜上 meta 18 · hint 16 · 按钮 16 | 顶栏右侧、底栏 | Body M / Caption |
| `--p-bg-page` #000 · `--p-text-1/3` · `--p-accent` #02A97B | 手机页底、文字、主按钮 / 选中 chip | 手机 theme |
| 手机滚轮选中 48/600 · 上下行 40 · 50% | TimePicker 视觉 | Wheel style |
| 手机计时大字 56/600 tabular-nums | running / paused | — |

## Layout trees

timer_set:glasses / setting（expanded 三区）:
```text
Column.hud-safe (pad 12×16)
  Row.header (space-between): meta「抬头计时」
  Column.mid (flex 1, center): Row(gap 16): ‹(20% at end) | 主信息「5 分钟」32 | ›(20% at end)
  Row.footer (flex-start): hint「转动调整 · 按下开始」16 · 60%
```

timer_run:glasses / running_expanded | paused（expanded 三区）:
```text
Column.hud-safe (pad 12×16)
  Row.header (space-between, align end): 主信息 剩余 m:ss 32（paused opacity 0.4） | meta「5 分钟计时」/「已暂停」18
  Column.mid (flex 1, center): ProgressBar(width 504, value = 剩余/总长，递减)
  Row.footer (flex-start, gap 12): Button 暂停|继续 · Button 取消
```

timer_run:glasses / running_ambient（ambient 顶中）:
```text
Column (height 100%, align center, padding-top 16)
  Toast(variant text)「剩 4 分」  ← 中央与底部留空
```

timer_done:glasses / ringing | overdue（expanded 三区）:
```text
Column.hud-safe (pad 12×16)
  Row.header (space-between): 主信息「时间到」/「已超时 1:23」32 | meta「5 分钟计时」18
  Column.mid (flex 1): 空
  Row.footer (flex-start, gap 12): Button 完成 · Button +1 分钟
```

phone_panel:phone / setting:
```text
StatusBar · NavBar(title 抬头计时)
Column.main (flex 1, center, gap 40)
  Row(wheels): Column[label 时 | 上 | 选中 | 下] ":" Column[分] ":" Column[秒]
  Row(wrap, gap 12): 6 × Button small（00:01:00 … 00:15:00；等于当前值 = primary）
Column.footer (pad 0 16 48): Button large primary 开始（draft=0 禁用）
```

phone_panel:phone / running | paused | done:
```text
StatusBar · NavBar
Column.main (center, gap 12): 大字 hh:mm:ss（paused 50%）| 次行 5 分钟计时 / 已暂停
   done: 标题「时间到」ty-display | 次行 5 分钟计时 或「已超时 1:23」(warn)
Column.footer (gap 12): Button large primary（暂停|继续|完成）· Button large secondary（取消|取消|+1 分钟）
```

## Focus（glasses，focus_mode: app）

| screen/state | focusIndex 0 | 1 | 说明 |
|--------------|--------------|---|------|
| setting | start_timer（时长本身） | — | 转动改值不移焦点；按下 = 开始 |
| running_expanded | pause_timer | cancel_timer | 转一格移焦点，到头不循环 |
| paused | resume_timer | cancel_timer | 同上 |
| ringing / overdue | finish_timer | add_one_minute | 同上 |
| running_ambient | — | — | 无焦点；任意旋钮输入只展开（不执行动作） |

焦点外观：命中 = `g-btn--primary`（100% 描边与字），未命中 = `g-btn--secondary`（20% 描边 / 40% 字）。rapp：`focusable:false`，样式绑 `focusIndex` 驱动的 State，不用系统矩形环。进入新状态 focusIndex 归 0。

## Events

| event | from | to | 端 |
|-------|------|----|----|
| knob_step ±1 | setting | setting（时长吸附到该方向下一阶梯，端点停） | glasses |
| knob_step ±1 | running_expanded / paused / ringing / overdue | 同态（focusIndex ±1） | glasses |
| knob_step / knob_press | running_ambient | running_expanded | glasses |
| knob_press | 任意 expanded | 执行 focusIndex 对应 action | glasses |
| tick: 5 秒无输入 | running_expanded | running_ambient | glasses |
| tick: 剩余 ≤10 秒 | running_ambient | running_expanded（视图强制） | glasses |
| tick: now ≥ endAt | running_* | ringing | both |
| tick: 到点后 60 秒 | ringing | overdue | both |
| phone_set_draft / phone_apply_preset | setting | setting | phone |
| phone_start | setting | running | phone |
| pause / resume / cancel / finish / add_one_minute | 见 features 转移表 | 同 | both（共用 store 方法） |

状态与转移的唯一实现：`src/state/model.ts`（纯函数 `applyEvent`），rapp store 直接照搬。剩余时间 = `endAt - now`，tick 只推进 `now`。

语言用 `?lang=`；业务屏不画「EN / 中」。

## Copy keys

以 `src/state/copy.ts` 为准（与 features.md 文案表一致；`{d}{n}{h}{m}{t}` 为占位）。

## Non-1:1

| 示意 | 真机计划 |
|------|----------|
| 手机滚轮是静态三行 + 点击/滚动 ±1 | SDK `TimePicker` 或 3 × `Wheel`（visibleCount 3，hours 0–99，min/sec 0–59，loop 视宿主手感定） |
| 手机预设用 guide `Button small` 当 chip | 同：`Button` small，选中 primary |
| 手机「开始」为全宽胶囊（参考截图是圆形按钮） | 沿用 guide large Button；不另造圆形控件 |
| 镜上 ‹ › 为字形 | 可换 16–20px 线性箭头 PNG（BLE 不支持 SVG） |
| 预览无提示音 | ringing：`audioPlayback.playResource`，目标 glasses → phone → 无；约 3 秒一次，60 秒停 |
| 预览 250ms tick | rapp：`jobs`/`setTimeout` 每秒刷新（ambient ≥60 秒时每分钟），只触发重绘 |
| 鼠标点镜上按钮 = 移焦点 + 按下 | 验收只认旋钮（键盘 ←/→/Enter） |
| 两页互不联动 | rapp 两 Scene 共享 store.timer，任一端操作 ≤1 秒反映到另一端 |

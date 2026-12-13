# 抬头计时 / Glance Timer

- app_id: glance_timer
- packageName 建议: com.squarrel.glancetimer
- locales: zh, en
- name_zh / name_en: 抬头计时 / Glance Timer
- categoryName: 效率工具（en 包 nameEn: Efficiency Tools）
- profile: glasses-store-v1
- 对标: Park 商店现有计时器（只能在手机上开始，眼镜只看）；Apple Watch 计时器（腕上直接选预设开始）；厨房旋钮计时器（转一下就走）
- 目标句_zh: 在眼镜上转动旋钮选时长、按下即开始，计时中只在视野顶部留一行剩余时间，到点在眼镜上提醒。
- 目标句_en: Turn the knob on the glasses to pick a duration and press it to start; while running only one line of remaining time stays at the top of view, and the glasses alert you when time is up.
- introduction_zh: 在眼镜上直接设定并开始倒计时，手机留在口袋里。
- introduction_en: Set and start a countdown right on your glasses, with your phone staying in your pocket.
- detailIntroduction_zh: 打开后转动眼镜旋钮调整时长，按下旋钮开始。计时中画面自动收起为视野顶部的一行剩余时间，不挡视线；转动或按下旋钮即展开，可暂停或取消。时间到时眼镜显示提醒并播放提示音（设备支持时）。需手机安装 RayNeo AI App 并与眼镜连接；手机端可用时/分/秒滚轮设定任意时长（最长 99 小时），两端状态同步。应用退出后不会提醒，重新打开会显示已超时多久。
- detailIntroduction_en: Open it, turn the knob to adjust the duration, and press it to start. While running, the view collapses to one line of remaining time at the top so it never blocks your sight; turn or press the knob to expand, pause or cancel. When time is up the glasses show an alert and play a chime (where supported). Requires the RayNeo AI App on your phone, connected to the glasses. On the phone you can set any duration with hour/minute/second wheels (up to 99 hours), and both sides stay in sync. No alert is given after the app is closed; reopening it shows how long ago the timer ended.

## 交付形态（按行为推断 · 强制）

| 形态 | 选择 | 理由（一句话） | 给 dev 的 manifest 提示 |
|------|------|----------------|-------------------------|
| 双端协作 | ✅ MVP | 核心卖点是「在眼镜上开始」，镜上可独立完成全流程；手机提供任意时长设定与同一计时的查看/控制（用户 2026-12-12 定） | `{"glasses":"always","phone":"flexible"}`；`runScene(GlassesScene)` + `runScene(PhoneScene,{on:'phone'})`，两 Scene 共享 store |

## 双端职责（设计必读）

| 端 | 职责 | 不做 |
|----|------|------|
| glasses | 选时长、开始、暂停/继续、取消、到点提醒、超时显示；计时中常驻顶中一行剩余时间 | 不做列表/表单；不做多计时器；不显示历史 |
| phone | 时/分/秒滚轮设任意时长（0–99 时）、预设 chip 一点即填、开始；显示同一计时的剩余并可暂停/继续/取消/完成/+1 分钟 | 不做闹钟/世界时钟/秒表等其他标签页；不做菜单；不做历史 |

一句话：为什么必须在眼镜上用？做饭、健身、实验、会议时双手忙或不便掏手机，抬头看一眼剩余时间、按一下键就能开始/暂停——这正是现有 Park 计时器缺的。

## 功能表（动作→结果 · 强制）

| feature_id | 端 | 输入方式 | 用户动作 → 系统结果 | desc_zh | desc_en | 优先级 | 成功标准 | 失败表现 | 验收_zh | 验收_en |
|------------|----|----------|---------------------|---------|---------|--------|----------|----------|---------|---------|
| timer_set | glasses | 旋钮转动 / 旋钮按下 | 打开应用 → 显示上次时长；转动旋钮 → 按预设阶梯减/增；按下 → 开始计时 | 镜上选时长并一键开始 | Pick a duration on the glasses and start with one press | P0 | 打开后 1 次确认即开始上次时长 | 阶梯到头不循环，停在端点 | 打开→确认，3 秒内进入计时；两个方向各转一格时长变化正确；到 1 分钟/15 分钟端点不再变化 | Open→confirm enters running within 3 s; one knob step each way changes the value correctly; stops at the 1 min / 15 min ends |
| timer_run | glasses | 旋钮转动 / 旋钮按下 | 计时中 → 展开态大数字 + 暂停/取消；5 秒无操作 → 收起为顶中一行；转动或按下旋钮 → 展开；暂停 → 冻结剩余；继续 → 恢复；取消 → 回选时长 | 计时中轻提示常驻，按键展开操作 | Ambient line while running; any key expands controls | P0 | 剩余时间按绝对结束时刻计算，暂停/继续误差 ≤1 秒 | 应用切后台时刷新可能延迟；恢复可见后立即按真实时间校正 | 5 分钟计时与手机时钟对比误差 ≤1 秒；5 秒无操作自动收起；收起时转动/按下旋钮只展开不执行动作 | 5-min timer drifts ≤1 s vs phone clock; collapses after 5 s idle; in ambient a knob turn or press only expands, never triggers an action |
| timer_done | glasses | 旋钮按下 / 旋钮转动 | 到点 → 展开态「时间到」+ 提示音（眼镜优先，其次手机，均不可用则仅画面）；确认「完成」→ 回选时长；「+1 分钟」→ 立即再计 1 分钟；60 秒无响应 → 停止提示音，转超时态并正计时显示已超时多久 | 到点镜上提醒，可完成或再加 1 分钟 | Alert on the glasses when time is up; finish or add 1 minute | P0 | 到点 1 秒内出现提醒（应用可见时） | 无音频目标时静默降级为仅画面；应用不在前台时可能延迟或不提醒 | 应用可见时到点 ≤1 秒提醒；提示音 60 秒后自动停；「+1 分钟」直接进入 1:00 计时 | Alert within 1 s when visible; chime stops after 60 s; "+1 min" goes straight to a 1:00 run |
| timer_restore | glasses | 无（自动） | 计时中退出/重开应用 → 读取存储的结束时刻：未到点则继续显示剩余；已到点则进入超时态显示「已超时 X」 | 重开应用恢复计时或显示已超时 | Reopening restores the timer or shows how long ago it ended | P0 | 重开后显示与真实时间一致 | 存储损坏 → 回到选时长，不报错弹窗 | 计时中退出，1 分钟后重开显示正确剩余；过点后重开显示超时时长 | Exit mid-run, reopen 1 min later shows correct remaining; reopen after end shows overdue time |
| voice_start | glasses | 语音（眼镜麦克风） | 选时长页说「五分钟」→ 直接开始 5 分钟 | 语音说时长直接开始 | Say a duration to start | P1 | 常见说法（N 分钟 / N 秒 / 半小时）识别并开始 | `ASR_UNCONFIGURED` / 拒绝授权 / 识别失败 → 提示后留在选时长页，旋钮照常可用 | 说「五分钟」开始 5:00；拒绝麦克风后仍可按键操作 | Saying "five minutes" starts 5:00; keys still work after mic denial |
| phone_panel | phone | 触控 | 手机打开应用 → 滚轮显示上次时长；滑动滚轮或点预设 chip 改时长；点「开始」→ 开始计时（眼镜同步进入计时）；计时中可暂停/继续/取消；到点可完成/+1 分钟 | 手机滚轮设任意时长并控制同一计时 | Set any duration with phone wheels and control the same timer | P0 | 手机操作后 ≤1 秒眼镜状态一致（眼镜在线时） | 时长为 0 时「开始」禁用；眼镜离线时按宿主规则（glasses always）无法启动应用 | 滚轮设 0:07:30 开始，眼镜显示 7:30 计时；手机暂停，眼镜显示已暂停；眼镜取消，手机回设定页 | Setting 0:07:30 on the phone starts a 7:30 run on the glasses; pausing on the phone shows paused on the glasses; cancelling on the glasses returns the phone to setup |

`feature_id` 稳定，preview 文件名、capture `--feature`、Scene 沿用。

### MVP 范围

- **本期必须（MVP）**：timer_set、timer_run、timer_done、timer_restore、phone_panel
- **后续迭代**：voice_start、手机端编辑预设列表
- 一句话最小可用：戴着眼镜，打开 → 按下 → 计时 → 到点眼镜提醒，全程不碰手机；需要非预设时长时在手机滚轮上设。

## 关键路径（幸福路径）

1. （glasses）打开抬头计时 → 选时长页显示上次时长（首次默认 5 分钟）。
2. （glasses）转动旋钮调整（可跳过）→ 按下旋钮 → 开始计时，展开态显示大数字。
3. （glasses）5 秒无操作 → 收起为顶中一行剩余时间，视野中央空出。
4. （glasses）到点 → 展开「时间到」+ 提示音 → 确认「完成」→ 回选时长页。

输入预算（镜上）：
- 开始上次时长：**按下 1 次**。
- 开始其他时长：≤ 3 格转动 + 按下 1 次（阶梯 6 档，从 5 分钟出发，到 1 分钟 3 格、到 15 分钟 2 格）。
- 计时中暂停：收起态转/按 1 次展开 + 按下 1 次 = **2 次**。

## 输入映射（iO 旋钮）

iO 眼镜唯一输入是右镜腿旋钮。SDK 把它交给 `UIScene.onInputEvent` 的 `KeyEvent`：旋钮转动 = 左/右键（本文事件 `key_left` / `key_right`），单击旋钮 = 确认（`key_confirm`）。手机 dpad 和桌面模拟器方向键/回车走同一映射。双击、长按只交还宿主，不承担必需操作。

- 选时长不用 SDK `Wheel` 组件：`Wheel` 要先进系统焦点调节态（多按 1 次，且有矩形焦点环）；本应用用自管单值步进，打开即可转。
- 待验证：哪个转向对应 `key_right`。本应用约定「顺时针/向前 = 加时长、焦点右移」；真机若相反，在 dev 映射层翻转，文案不改。

## 跨端关系（可选）

- 两端 Scene 读写同一 `store.timer`；任一端开始/暂停/继续/取消/完成/+1 分钟，另一端 ≤1 秒反映。最后一次操作为准（单用户、单计时器）。
- 手机开始 → 眼镜进入 `running_expanded`，5 秒后收起 ambient（与镜上开始一致）。
- 手机设定的非阶梯时长（如 7:30）→ 写 `lastDurationMs`；眼镜选时长页显示 7:30，转动一格吸附到该方向最近的阶梯值（7:30 右转 → 10:00，左转 → 5:00）。
- 眼镜选时长页转动不改手机滚轮（只在开始时写 `lastDurationMs`，避免手机滚轮跟着跳）。

## 数据与所有权（开发对齐 · 强制）

| 字段/实体 | 类型意图 | 默认值 | 谁可写 | 层：memory / storage / files / cloud | 双端共享 |
|-----------|----------|--------|--------|--------------------------------------|----------|
| timer.status | enum `setting \| running \| paused \| ringing \| overdue` | `setting` | both | memory + storage | yes |
| timer.durationMs | number，本次计时总时长，1 秒–99:59:59 | 300000 | both | memory + storage | yes |
| timer.endAt | number，epoch ms，仅 running/ringing/overdue 有效 | null | both | memory + storage | yes |
| timer.remainingMs | number，仅 paused 有效 | null | both | memory + storage | yes |
| lastDurationMs | number，下次打开预选（每次开始时写） | 300000 | both | storage | yes |
| presetLadderMs | number[]，眼镜旋钮阶梯 = 手机 chip | 1,2,3,5,10,15 分钟 | 常量（后续手机可编辑） | 常量 | yes |
| ui.focusIndex | number，镜上自管焦点 | 0 | glasses | memory | no |
| ui.phoneDraftMs | number，手机滚轮当前值（未开始） | = lastDurationMs | phone | memory | no |

- 剩余时间一律 `endAt - Date.now()` 计算；`jobs`/定时器只触发刷新，**禁止**按回调次数累加（SDK 明确后台时不准点）。
- 持久化：`timer` 在每次状态转移时写 `storage`（KV 远低于 128 KiB）。
- 无云端、无账号、无网络（`networkHosts` 为空）→ dev 判**简单档**架构。
- 权限：MVP 无需受控权限（提示音为包内资源，dev 用 `rapp lint` 复核 `audioPlayback` 是否需声明）；P1 voice_start 需 `microphone`。

## 界面与状态（设计对齐 · 强制）

全局状态机（字面量稳定，preview `data-state` 与 rapp 共用）：
`setting | running_expanded | running_ambient | paused | ringing | overdue`

全局转移表（眼镜屏；手机屏见 `screen:phone_panel:phone`，共享同一 `timer.status`）：

| event | from | to | 端 |
|-------|------|----|----|
| app_open（无存储或存储 status=setting） | — | setting | glasses |
| app_open（存储 running 且 endAt 未到） | — | running_expanded | glasses |
| app_open（存储 running/ringing 且 endAt 已过） | — | overdue | glasses |
| app_open（存储 paused） | — | paused | glasses |
| key_left / key_right | setting | setting（时长 ∓ 一档，端点停住） | glasses |
| key_confirm | setting | running_expanded | glasses |
| idle_5s | running_expanded | running_ambient | glasses |
| key_any（旋钮转动或按下，仅展开不执行） | running_ambient | running_expanded | glasses |
| remaining_le_10s | running_ambient | running_expanded | glasses |
| key_confirm @pause | running_expanded | paused | glasses |
| key_confirm @cancel | running_expanded / paused | setting | glasses |
| key_confirm @resume | paused | running_expanded | glasses |
| time_up（可见时） | running_expanded / running_ambient | ringing | glasses |
| scene_visible（endAt 已过） | running_* | overdue（若距到点 <60 秒则 ringing） | glasses |
| key_confirm @finish | ringing / overdue | setting | glasses |
| key_confirm @add_1min | ringing / overdue | running_expanded（durationMs=60000） | glasses |
| ring_timeout_60s | ringing | overdue | glasses |
| key_back | 任意 | 交还宿主（退出/隐藏；timer 已在存储中） | glasses |
| phone_start / phone_pause / phone_resume / phone_cancel / phone_finish / phone_add_1min | 对应状态 | 同镜上同名动作的目标状态 | phone → glasses |

### screen:timer_set:glasses

- screen_id: `timer_set:glasses`
- 目的：一眼看到「将要计时多久」，确认即开始。
- 主信息：时长大数字（如 `5:00`），居中。
- 次信息 / 操作：时长两侧方向箭头 + 底部提示行「转动调整 · 按下开始」。
- 布局原型：`expanded`（三区：顶栏应用名 / 中区时长 / 底栏提示）
- 状态：`setting`
- 各状态 UI：转动时数字即时变化；到端点时对应箭头降到 20% 透明度。`lastDurationMs` 不在阶梯上（手机设的）时照常显示，转动吸附到该方向最近阶梯值；≥1 小时显示 `h:mm:ss`。
- 文案 key：

| key | zh | en | 出现状态 |
|-----|----|----|----------|
| app.title | 抬头计时 | Glance Timer | setting |
| set.hint | 转动调整 · 按下开始 | Turn to adjust · Press to start | setting |
| set.unit.min | 分钟 | min | setting |

- 焦点/旋钮：单焦点（时长本身），focusIndex 恒 0；转动改值不移焦点；按下=`start_timer`。
- 操作列表：`dec_duration` / `inc_duration` / `start_timer`

### screen:timer_run:glasses

- screen_id: `timer_run:glasses`
- 目的：抬头 2 秒内知道还剩多少；需要时一键暂停或取消。
- 主信息：
  - running_expanded：剩余 `m:ss` 大数字；≥1 小时显示 `h:mm:ss`（手机可设长时长）。
  - running_ambient：顶中单行胶囊，≥1 小时显示「剩 1 时 5 分」，≥60 秒显示「剩 5 分」（向上取整、每分钟刷新），<60 秒显示秒数。
  - paused：剩余数字 40% 透明度 + 「已暂停」。
- 次信息 / 操作：expanded/paused 底栏两个动作。
- 布局原型：`ambient` + `expanded`（两套壳，勿混用）；paused 用 expanded 壳。
- 状态：`running_expanded | running_ambient | paused`
- 各状态 UI：expanded 每秒刷新；ambient 按上面节流；paused 不刷新。
- 文案 key：

| key | zh | en | 出现状态 |
|-----|----|----|----------|
| run.pause | 暂停 | Pause | running_expanded |
| run.cancel | 取消 | Cancel | running_expanded, paused |
| run.resume | 继续 | Resume | paused |
| run.paused | 已暂停 | Paused | paused |
| run.ambient.min | 剩 {n} 分 | {n} min left | running_ambient |
| run.ambient.sec | 剩 {n} 秒 | {n} s left | running_ambient |
| run.ambient.hm | 剩 {h} 时 {m} 分 | {h} h {m} min left | running_ambient |
| toast.cancelled | 已取消 | Cancelled | setting（取消后 Toast） |

- 焦点/旋钮：expanded 默认 focusIndex=0 在「暂停」，转一格=「取消」；paused 默认在「继续」，转一格=「取消」；ambient 无焦点，转动或按下只展开。到头不循环。
- 操作列表：`pause_timer` / `cancel_timer` / `resume_timer` / `expand_view`
- 取消不二次确认：代价低（重开只需 1 次确认），用 Toast 告知。

### screen:timer_done:glasses

- screen_id: `timer_done:glasses`
- 目的：明确告诉用户「时间到」，一键完成或再来 1 分钟。
- 主信息：
  - ringing：「时间到」+ 次行「5 分钟计时」。
  - overdue：「已超时 1:23」（正计时，<1 小时每秒刷新，≥1 小时每分钟刷新）。
- 次信息 / 操作：底栏「完成」「+1 分钟」。
- 布局原型：`expanded`
- 状态：`ringing | overdue`
- 各状态 UI：ringing 播提示音（每约 3 秒一次，最长 60 秒）；不做高频闪烁；overdue 静音。
- 提示音：先查 `audioPlayback.capabilities()`，目标顺序 glasses → phone → 无（仅画面，不报错）。
- 文案 key：

| key | zh | en | 出现状态 |
|-----|----|----|----------|
| done.title | 时间到 | Time's up | ringing |
| done.sub | {d}计时 | {d} timer | ringing |
| done.overdue | 已超时 {t} | Over by {t} | overdue |
| done.finish | 完成 | Done | ringing, overdue |
| done.add1 | +1 分钟 | +1 min | ringing, overdue |

- 焦点/旋钮：默认 focusIndex=0 在「完成」，转一格=「+1 分钟」。
- 操作列表：`finish_timer` / `add_one_minute`

### screen:phone_panel:phone

- screen_id: `phone_panel:phone`
- 参考：用户提供的手机计时器截图（时/分/秒三列滚轮 + 预设 chip 行 + 底部圆形「开始」）。只借布局，视觉用 RayNeo 手机规范 token；不做截图里的侧边标签栏（闹钟/世界时钟/秒表）和右上菜单。
- 目的：任意时长设定与同一计时的查看/控制。
- 主信息：
  - setting：三列滚轮「时 / 分 / 秒」（0–99 / 0–59 / 0–59，`TimePicker` 或 3 个 `Wheel`），选中行大字，上下行淡显；初值 = `lastDurationMs`。
  - running / paused：滚轮位置换成剩余 `hh:mm:ss` 大字；paused 降透明度 + 「已暂停」。
  - ringing / overdue：「时间到」/「已超时 {t}」。
- 次信息 / 操作：
  - setting：滚轮下方预设 chip 一行（`00:01:00` `00:02:00` `00:03:00` `00:05:00` `00:10:00` `00:15:00`，可横滑），点 chip = 把滚轮设为该值，不直接开始；底部圆形主按钮「开始」，时长为 0 时禁用。
  - running：底部「暂停」（主）+「取消」。paused：「继续」（主）+「取消」。ringing/overdue：「完成」（主）+「+1 分钟」。
- 布局原型：`form`（setting）/ `detail`（其余）
- 状态（与眼镜共享 `timer.status`，手机自身只有 4 个视图）：`setting | running | paused | done`（done 覆盖 ringing 与 overdue）
- 转移表：

| event | from | to | 端 |
|-------|------|----|----|
| wheel_change / tap_preset | setting | setting（`ui.phoneDraftMs` 变） | phone |
| tap_start（draft > 0） | setting | running（眼镜 → running_expanded） | phone |
| tap_pause | running | paused | phone |
| tap_resume | paused | running | phone |
| tap_cancel | running / paused | setting | phone |
| time_up | running | done（ringing） | phone |
| tap_finish | done | setting | phone |
| tap_add_1min | done | running（1:00） | phone |
| glasses 任一动作 | 任意 | 跟随共享 `timer.status` | glasses → phone |

- 文案 key：

| key | zh | en | 出现状态 |
|-----|----|----|----------|
| phone.col.h | 时 | Hours | setting |
| phone.col.m | 分 | Minutes | setting |
| phone.col.s | 秒 | Seconds | setting |
| phone.start | 开始 | Start | setting |
| phone.pause | 暂停 | Pause | running |
| phone.resume | 继续 | Resume | paused |
| phone.cancel | 取消 | Cancel | running, paused |
| phone.paused | 已暂停 | Paused | paused |
| phone.done.title | 时间到 | Time's up | done |
| phone.done.overdue | 已超时 {t} | Over by {t} | done |
| phone.finish | 完成 | Done | done |
| phone.add1 | +1 分钟 | +1 min | done |

- 操作列表（`data-action`）：`set_wheel` / `apply_preset` / `start_timer` / `pause_timer` / `resume_timer` / `cancel_timer` / `finish_timer` / `add_one_minute`（与眼镜同名动作共用 store 方法）
- 手机端不播提示音以外的通知；提示音目标规则同 timer_done（glasses → phone → 无）。

### timer_restore（无独立屏）

复用上面三屏，入口由 `app_open` 转移决定；存储读失败 → `setting`，不弹错误。

## 信息架构约束（镜上）

- 单屏结论行数 ≤3；ambient 仅 1 行，位于安全区顶中，中央与底部留空。
- 同级动作 ≤2（底栏两个按钮）。
- 禁止：长表单、数字键盘、精确指针、长按/双击作为必需操作、高频闪烁提醒。
- 黑底 + `#44FF66` 单色，透明度档 100/40/20。
- 手机承担：任意时长（滚轮）、同一计时的查看与控制；后续：预设编辑。

## 不做

- 多个计时器同时运行
- 秒表（正计时）、按时刻的闹钟、番茄钟循环
- 历史记录 / 统计
- 账号、云同步、网络请求
- 应用退出后的后台提醒（SDK 无系统后台唤醒；上架文案已如实说明）
- 桌面 Widget（动态刷新最短 60 秒，不适合倒计时）

## 待验证（dev 在模拟器/真机确认）

- 眼镜 Scene 隐藏（回 Launcher）但应用未退出时，`jobs` 是否继续触发、到点能否提醒。结论写回本文件「不做」或 timer_done 失败表现。
- iO 眼镜 `audioPlayback` 是否列出 `glasses` 目标。
- 旋钮转向与 `key_left` / `key_right` 的对应（见「输入映射」）。
- 提示音资源需自制或使用可商用素材，记录来源。

## 确认状态

- [x] 用户已确认功能对错（设计前，2026-12-12，含手机滚轮页与预设 1/2/3/5/10/15 分钟）

import { applyEvent, stateFromSearch, type AppEvent } from "./state/model";
import type { AppState } from "./state/types";
import { renderGlasses } from "./scenes/glasses";
import "@shared/tokens/glasses.css";

/**
 * 镜上示意 / 截图入口。?state=&lang= 冻结态（不 tick）。与手机页互不联动。
 * 键盘模拟旋钮：← / → = 转动一格，Enter / 空格 = 按下（与模拟器方向键/回车映射一致）。
 */
const el = document.querySelector<HTMLElement>("#app");
if (!el) throw new Error("#app missing");
const root: HTMLElement = el;
document.body.className = "hud-page";

const init = stateFromSearch();
let state: AppState = init.state;

function dispatch(event: AppEvent): void {
  state = applyEvent(state, event);
  renderGlasses(root, state, dispatch);
}

window.addEventListener("keydown", (e) => {
  if (e.repeat) return;
  if (e.key === "ArrowLeft") dispatch({ type: "knob_step", dir: -1 });
  else if (e.key === "ArrowRight") dispatch({ type: "knob_step", dir: 1 });
  else if (e.key === "Enter" || e.key === " ") dispatch({ type: "knob_press" });
  else return;
  e.preventDefault();
});

if (!init.frozen) setInterval(() => dispatch({ type: "tick", now: Date.now() }), 250);
renderGlasses(root, state, dispatch);

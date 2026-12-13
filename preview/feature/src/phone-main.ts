import { applyEvent, stateFromSearch, type AppEvent } from "./state/model";
import type { AppState } from "./state/types";
import { renderPhone } from "./scenes/phone/phone_panel";
import "@shared/tokens/phone.css";

/** 手机示意 / 截图入口。?state=&lang= 冻结态（不 tick）。与镜上页互不联动。 */
const el = document.querySelector<HTMLElement>("#app");
if (!el) throw new Error("#app missing");
const root: HTMLElement = el;
document.body.className = "phone-page";

const init = stateFromSearch();
let state: AppState = init.state;

function dispatch(event: AppEvent): void {
  state = applyEvent(state, event);
  renderPhone(root, state, dispatch);
}

if (!init.frozen) setInterval(() => dispatch({ type: "tick", now: Date.now() }), 250);
renderPhone(root, state, dispatch);

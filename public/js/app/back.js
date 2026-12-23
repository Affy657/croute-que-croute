import * as api from "./api.js";
import { ui, screen, openPage, pickerIsOpen } from "./screens.js";
import { S } from "./state.js";
import { goBack, goHome, leaveRun } from "./pages.js";
import { pauseRun } from "./run.js";

const DEEP = new Set(["profile", "qr", "link"]);
const WATCHED = [ui.menu, ui.over, ui.board, ui.hud, ui.info, ui.settings, ui.qr, ui.link, ui.ach, ui.profile, ui.linkForm, ui.installPop, ui.pickSkins];

let moving = false;

function level() {
  if (openPage()) return (S.mode === "over" ? 2 : 1) + (DEEP.has(screen()) ? 1 : 0);
  if (screen() !== "menu") return 1;
  return pickerIsOpen() || !ui.linkForm.hidden || !ui.installPop.hidden ? 1 : 0;
}

/** @returns {number | null} */
const place = () => (history.state && Number.isInteger(history.state.level) ? history.state.level : null);

function sync() {
  if (moving || api.reloading()) return;
  const want = level(), at = place();
  if (at === null) history.replaceState({ level: want }, "");
  else if (at > want) {
    moving = true;
    history.go(want - at);
  } else for (let next = at + 1; next <= want; next++) history.pushState({ level: next }, "");
}

function stepBack() {
  if (goBack()) return;
  if (S.mode === "over") goHome();
  else if (S.mode === "play" && S.held) leaveRun();
  else if (S.mode === "play") pauseRun();
  else if (!ui.linkForm.hidden) ui.newAccount.click();
}

function onPop() {
  const at = place();
  if (moving) moving = false;
  else if (at !== null) {
    for (let before = Infinity; level() > at && level() < before;) {
      before = level();
      stepBack();
    }
  }
  sync();
}

export function initBack() {
  if (navigator.standalone === true) return;
  if (place() === null) history.replaceState({ level: 0 }, "");
  window.addEventListener("popstate", onPop);
  const watcher = new MutationObserver(sync);
  for (const el of WATCHED) watcher.observe(el, { attributes: true, attributeFilter: ["hidden"] });
  sync();
}

import { hourOf, when } from "../shared/format.js";

const TOAST_MS = 4000;

/** @param {string} id */
export const $ = (id) => document.getElementById(id);
export const day = when;
export const hour = hourOf;

/** @type {Timer} */
let toastTimer = null;

/** @param {HTMLElement} el @param {string} text */
export function say(el, text) {
  el.textContent = text || "";
  el.hidden = !text;
}

/** @param {string} text */
export function toast(text) {
  say($("toast"), text);
  clearTimeout(/** @type {number} */ (toastTimer));
  toastTimer = setTimeout(() => say($("toast"), ""), TOAST_MS);
}

/** @type {MakeCell} */
export function cell(tag, cls, text) {
  const el = document.createElement(tag);
  el.className = cls;
  el.textContent = text;
  return el;
}

/** @param {string} label @param {string} cls @param {() => void} run */
export function button(label, cls, run) {
  const btn = cell("button", "btn " + cls, label);
  btn.type = "button";
  btn.addEventListener("click", run);
  return btn;
}

/** @param {any} modal */
export function openModal(modal) {
  if (modal.hasAttribute("open")) return;
  if (modal.showModal) modal.showModal();
  else modal.setAttribute("open", "");
}

/** @param {any} modal */
export function closeModal(modal) {
  if (!modal.hasAttribute("open")) return;
  if (modal.close) modal.close();
  else {
    modal.removeAttribute("open");
    modal.dispatchEvent(new Event("close"));
  }
}

/** @type {((ok: boolean) => void) | null} */
let answer = null;

/** @param {boolean} ok */
function settle(ok) {
  const done = answer;
  answer = null;
  closeModal($("ask"));
  if (done) done(ok);
}

/**
 * @param {{ title: string, text: string, yes: string, danger?: boolean }} question
 * @returns {Promise<boolean>}
 */
export function ask({ title, text, yes, danger }) {
  settle(false);
  $("askTitle").textContent = title;
  $("askText").textContent = text;
  $("askYes").textContent = yes;
  $("askYes").classList.toggle("danger", !!danger);
  openModal($("ask"));
  return new Promise((ok) => { answer = ok; });
}

export function closeModals() {
  settle(false);
  closeModal($("sheet"));
}

$("askYes").addEventListener("click", () => settle(true));
$("askNo").addEventListener("click", () => settle(false));
$("ask").addEventListener("close", () => settle(false));
for (const modal of document.querySelectorAll(".modal")) {
  modal.addEventListener("click", /** @param {Event} e */ (e) => {
    const target = /** @type {Element} */ (e.target);
    if (target === modal || target.closest("[data-shut]")) closeModal(modal);
  });
}

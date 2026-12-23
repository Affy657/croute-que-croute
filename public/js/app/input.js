import { X_MIN, X_MAX, Y_MIN, Y_MAX, clamp } from "../game/field.js";
import { store, KEYS } from "../shared/store.js";

export const SENS_MIN = 0.8, SENS_MAX = 2.8, SENS_DEFAULT = 1.8;

function savedSens() {
  const v = Number(store.get(KEYS.sensitivity));
  return v ? clamp(v / 10, SENS_MIN, SENS_MAX) : SENS_DEFAULT;
}

export const controls = { sens: savedSens(), aim: store.get(KEYS.mouseAim) === "1", hold: store.get(KEYS.touchHold) === "1" };
export const hasMouse = () => window.matchMedia("(any-pointer: fine)").matches;
export const hasTouch = () => window.matchMedia("(any-pointer: coarse)").matches;

/** @param {number} v */
export function setSens(v) {
  controls.sens = clamp(v, SENS_MIN, SENS_MAX);
  store.set(KEYS.sensitivity, Math.round(controls.sens * 10));
}

/** @param {boolean} on */
export function setAim(on) {
  controls.aim = on;
  store.set(KEYS.mouseAim, on ? "1" : null);
}

/** @param {boolean} on */
export function setHold(on) {
  controls.hold = on;
  store.set(KEYS.touchHold, on ? "1" : null);
}

export const guessDevice = () => (window.matchMedia("(pointer: coarse)").matches ? "mobile" : "pc");

const TIGHT = ["menu", "over", "qr", "link"];
/** @param {Element | null} el */
const scrolls = (el) => !!el && (!TIGHT.includes(el.id) || el.scrollHeight > el.clientHeight);

/** @param {HTMLCanvasElement} canvas @param {InputHooks} b */
export function createInput(canvas, { active, scale, view, toast }) {
  const pend = { x: 0, y: 0 };
  /** @type {Pt | null} */
  let aim = null;
  const finger = { held: false, touch: false, aim: false, x: 0, y: 0, at: 0 };
  /** @type {Map<number, Pt>} */
  const spare = new Map();
  /** @type {{ id: number, lx: number, ly: number } | null} */
  let drag = null, /** @type {Pt | null} */ mouse = null, poked = false, /** @type {string | null} */ used = null;

  /** @param {number} x @param {number} y */
  const toField = (x, y) => {
    const { ox, oy } = view(), s = scale();
    return { x: clamp((x - ox) / s, X_MIN, X_MAX), y: clamp((y - oy) / s, Y_MIN, Y_MAX) };
  };

  /** @param {PointerEvent} e */
  const begin = (e) => {
    drag = { id: e.pointerId, lx: e.clientX, ly: e.clientY };
    finger.aim = e.pointerType !== "mouse" && controls.hold;
    if (e.pointerType === "mouse") return;
    Object.assign(finger, { held: true, touch: true, x: e.clientX, y: e.clientY, at: performance.now() });
    if (finger.aim) aim = toField(e.clientX, e.clientY);
  };

  /** @param {PointerEvent} e */
  const end = (e) => {
    spare.delete(e.pointerId);
    if (!drag || e.pointerId !== drag.id) return;
    const next = spare.entries().next().value;
    if (next) {
      const [id, p] = next;
      spare.delete(id);
      drag = { id, lx: p.x, ly: p.y };
      Object.assign(finger, { x: p.x, y: p.y });
      if (finger.aim) aim = toField(p.x, p.y);
    } else {
      drag = null;
      finger.held = false;
    }
  };

  canvas.addEventListener("pointerdown", (e) => {
    if (!active()) return;
    poked = true;
    if (!drag) begin(e);
    else if (e.pointerType !== "mouse") spare.set(e.pointerId, { x: e.clientX, y: e.clientY });
    else return;
    e.preventDefault();
  });

  window.addEventListener("pointermove", (e) => {
    const s = spare.get(e.pointerId);
    if (s) {
      s.x = e.clientX;
      s.y = e.clientY;
      return;
    }
    const k = controls.sens / scale();
    if (e.pointerType === "mouse" && controls.aim) {
      canvas.style.cursor = active() ? "none" : "";
      mouse = { x: e.clientX, y: e.clientY };
      if (!active()) return;
      used = "pc";
      aim = toField(e.clientX, e.clientY);
      return;
    }
    if (e.pointerType === "mouse" && !drag) {
      if (active() && mouse) {
        used = "pc";
        pend.x += (e.clientX - mouse.x) * k;
        pend.y += (e.clientY - mouse.y) * k;
      }
      mouse = { x: e.clientX, y: e.clientY };
      return;
    }
    if (!drag || e.pointerId !== drag.id || !active()) return;
    if (used !== "pc") used = e.pointerType === "mouse" ? "pc" : "mobile";
    if (finger.aim) aim = toField(e.clientX, e.clientY);
    else {
      pend.x += (e.clientX - drag.lx) * k;
      pend.y += (e.clientY - drag.ly) * k;
    }
    drag.lx = finger.x = e.clientX;
    drag.ly = finger.y = e.clientY;
    if (e.pointerType === "mouse") mouse = { x: e.clientX, y: e.clientY };
  });

  window.addEventListener("pointerout", (e) => {
    if (e.pointerType === "mouse" && !e.relatedTarget) mouse = null;
  });
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);
  document.addEventListener("touchmove", (e) => {
    if (!(e.target instanceof Element && scrolls(e.target.closest(".board-list, .info-screen, #menu, .veil")))) e.preventDefault();
  }, { passive: false });

  const offAim = () => {
    const t = toast();
    return aim && (Math.abs(aim.x - t.x) > 0.01 || Math.abs(aim.y - t.y) > 0.01) ? { x: aim.x - t.x, y: aim.y - t.y } : null;
  };

  return {
    begin,
    finger,
    device: () => used || guessDevice(),
    reset() {
      drag = null;
      aim = null;
      poked = false;
      spare.clear();
      pend.x = 0;
      pend.y = 0;
      finger.held = false;
    },
    pending: () => pend.x !== 0 || pend.y !== 0 || !!offAim(),
    poked: () => poked,
    fresh() {
      used = null;
    },
    take() {
      const d = aim ? offAim() || { x: 0, y: 0 } : { x: pend.x, y: pend.y };
      poked = false;
      pend.x = 0;
      pend.y = 0;
      return d;
    }
  };
}

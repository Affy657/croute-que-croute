import { store, KEYS } from "../shared/store.js";
import { net, call } from "./api.js";

const RESEND_MS = 24 * 3600 * 1000;
const READY_MS = 8000;
export const PUSH_FAILED = "Impossible d'activer les notifications sur cet appareil.";

export const pushKey = () => (net.board?.me && net.board.push) || null;
const supported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

/** @param {string} mode @returns {"hidden" | "install" | "unsupported" | "denied" | "on" | "off"} */
export function pushState(mode) {
  if (!pushKey()) return "hidden";
  if (!supported()) return mode === "ios" ? "install" : "unsupported";
  if (Notification.permission === "denied") return "denied";
  return Notification.permission === "granted" && store.get(KEYS.push) ? "on" : "off";
}

/** @param {string} text */
export function keyBytes(text) {
  const raw = atob(text.replaceAll("-", "+").replaceAll("_", "/") + "===".slice((text.length + 3) % 4));
  return Uint8Array.from(raw, (c) => /** @type {number} */ (c.codePointAt(0)));
}

/** @param {PushSubscription} sub @param {string} key */
function sameKey(sub, key) {
  const own = sub.options?.applicationServerKey;
  if (!own) return true;
  const a = new Uint8Array(own), b = keyBytes(key);
  return a.length === b.length && a.every((x, i) => x === b[i]);
}

/** @param {string} key @returns {Promise<PushSubscription>} */
async function subscription(key) {
  const late = new Promise((_, no) => setTimeout(() => no(new Error(PUSH_FAILED)), READY_MS));
  const reg = await Promise.race([navigator.serviceWorker.ready, late]);
  let sub = await reg.pushManager.getSubscription();
  if (sub && !sameKey(sub, key)) {
    await sub.unsubscribe();
    sub = null;
  }
  return sub || reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) });
}

export async function enablePush() {
  const key = pushKey();
  if (!key) return false;
  if ((await Notification.requestPermission()) !== "granted") return false;
  /** @type {PushSubscription} */
  let sub;
  try {
    sub = await subscription(key);
  } catch (e) {
    throw Object.assign(new Error(PUSH_FAILED), { local: true });
  }
  await call("PUT", "/api/me/push", sub.toJSON());
  store.set(KEYS.push, String(Date.now()));
  return true;
}

export async function disablePush() {
  await call("DELETE", "/api/me/push");
  store.set(KEYS.push, null);
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription().catch(() => null);
  if (sub) await sub.unsubscribe().catch(() => false);
}

export async function keepPush() {
  const kept = store.get(KEYS.push), at = Number(kept) || 0, key = pushKey();
  if (!at || !key || !supported() || Notification.permission !== "granted" || Date.now() - at < RESEND_MS) return;
  store.set(KEYS.push, String(Date.now()));
  return subscription(key).then((sub) => call("PUT", "/api/me/push", sub.toJSON())).catch(() => {
    if (store.get(KEYS.push)) store.set(KEYS.push, kept);
    return null;
  });
}

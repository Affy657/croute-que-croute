import { store as storage, KEYS } from "../shared/store.js";
import { timeout } from "../shared/timeout.js";
import { skewOf } from "./tools.js";

const CALL_MS = 10000, OFFLINE = "Pas de réseau, réessaie.";
/** @type {{ token: string | null, skew: number, onSignOut: () => void }} */
export const session = { token: storage.get(KEYS.adminToken), skew: 0, onSignOut: () => {} };

export const serverNow = () => Date.now() + session.skew;

/** @param {number | undefined} now @param {number} sent */
export function syncClock(now, sent) {
  if (typeof now === "number") session.skew = skewOf(now, sent, Date.now());
}

/** @param {string | null} token */
export function setToken(token) {
  session.token = token;
  storage.set(KEYS.adminToken, token || null);
}

/** @param {string} method @param {string} path @param {unknown} [body] */
export async function call(method, path, body) {
  const { token } = session;
  /** @type {Record<string, string>} */
  const headers = { "content-type": "application/json" };
  if (token) headers.authorization = "Bearer " + token;
  let res;
  try {
    res = await fetch(path, { method, headers, body: body ? JSON.stringify(body) : undefined, signal: timeout(CALL_MS) });
  } catch (e) {
    throw new Error(OFFLINE);
  }
  const json = await res.json().catch(() => null);
  if (res.status === 401 && token) session.onSignOut();
  if (!res.ok) throw Object.assign(new Error((json && json.error) || OFFLINE), { status: res.status });
  if (json === null) throw new Error(OFFLINE);
  return json;
}

/** @param {number} ms */
export function since(ms) {
  const min = Math.floor((serverNow() - ms) / 60000);
  if (min < 1) return "à l'instant";
  if (min < 60) return "il y a " + min + " min";
  if (min < 1440) return "il y a " + Math.floor(min / 60) + " h";
  return "il y a " + Math.floor(min / 1440) + " j";
}

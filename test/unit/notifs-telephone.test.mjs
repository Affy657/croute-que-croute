import "./env.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

const { keyBytes, pushState, keepPush } = await import("../../public/js/app/notifs.js");
const { net, linkWith } = await import("../../public/js/app/api.js");

test("notifications : la clé du serveur se décode quelle que soit sa longueur", () => {
  for (let n = 1; n <= 70; n++) {
    const bytes = Uint8Array.from({ length: n }, (_, i) => (i * 37 + n) % 256);
    assert.deepEqual(keyBytes(Buffer.from(bytes).toString("base64url")), bytes, String(n));
  }
});

test("notifications : carte cachée sans clé côté serveur ou sans compte", () => {
  net.board = null;
  assert.equal(pushState("prompt"), "hidden");
  net.board = { push: null, me: { pseudo: "Lou" } };
  assert.equal(pushState("prompt"), "hidden");
  net.board = { push: "BClé", me: null };
  assert.equal(pushState("prompt"), "hidden");
  net.board = { push: "BClé", me: { pseudo: "Lou" } };
  assert.equal(pushState("ios"), "install");
  assert.equal(pushState("prompt"), "unsupported");
  net.board = null;
});

test("notifications : un compte reconnecté renvoie l'abonnement tout de suite, et un envoi raté est retenté au classement suivant", async () => {
  const day = 24 * 3600 * 1000, recent = String(Date.now() - 1000), old = String(Date.now() - 2 * day), before = globalThis.fetch;
  let up = true, sent = 0;
  const board = { now: Date.now(), event: null, next: null, top: [], count: 0, pcTop: [], pcCount: 0, eventTop: [], eventCount: 0, push: "BCle", me: { id: "lou", pseudo: "Lou", best: 0, rank: null } };
  globalThis.fetch = async (path) => {
    if (path === "/api/me/push") {
      if (!up) throw new TypeError("Failed to fetch");
      sent++;
    }
    return { ok: true, status: 200, json: async () => (path === "/api/link" ? { token: "c".repeat(48), pseudo: "Lou" } : path === "/api/board" ? board : {}) };
  };
  const sub = { options: {}, toJSON: () => ({ endpoint: "https://push.test/1", keys: {} }) };
  const had = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", { configurable: true, value: { ...navigator, onLine: true, userAgent: navigator.userAgent, serviceWorker: { ready: Promise.resolve({ pushManager: { getSubscription: async () => sub } }) } } });
  globalThis.window ??= globalThis;
  Object.assign(globalThis.window, { PushManager: class {}, Notification: { permission: "granted" } });
  globalThis.Notification = globalThis.window.Notification;
  try {
    localStorage.setItem("cv-notifs", recent);
    net.board = board;
    await keepPush();
    assert.equal(sent, 0);
    await linkWith("ABCD2345");
    await keepPush();
    assert.equal(sent, 1);
    localStorage.setItem("cv-notifs", old);
    up = false;
    await keepPush();
    assert.equal(localStorage.getItem("cv-notifs"), old);
    up = true;
    await keepPush();
    assert.equal(sent, 2);
    assert.ok(Number(localStorage.getItem("cv-notifs")) > Number(old));
  } finally {
    globalThis.fetch = before;
    Object.defineProperty(globalThis, "navigator", had);
    localStorage.removeItem("cv-notifs");
    net.board = null;
  }
});

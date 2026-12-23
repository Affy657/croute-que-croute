import "./env.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";

const { keyBytes, pushState } = await import("../../public/js/app/notifs.js");
const { net } = await import("../../public/js/app/api.js");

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

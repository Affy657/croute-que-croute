import "./env.mjs";
import { test, mock } from "node:test";
import assert from "node:assert/strict";

let calls = 0;
globalThis.fetch = async (path) => {
  if (path === "/api/resume") calls++;
  throw new TypeError("Failed to fetch");
};

const api = await import("../../public/js/app/api.js");
const settle = async () => {
  for (let i = 0; i < 20; i++) await Promise.resolve();
};

test("reprise du compte ratée en boucle : essais de plus en plus espacés, aucun écran éteint", async () => {
  mock.timers.enable({ apis: ["setTimeout"] });
  try {
    await api.refreshBoard();
    const at = [];
    for (let s = 1; s <= 120; s++) {
      const before = calls;
      mock.timers.tick(1000);
      await settle();
      if (calls > before) at.push(s);
    }
    assert.deepEqual(at, [3, 9, 21, 45, 75, 105]);
    document.hidden = true;
    const before = calls;
    mock.timers.tick(120000);
    await settle();
    assert.equal(calls, before);
  } finally {
    document.hidden = false;
    mock.timers.reset();
  }
});

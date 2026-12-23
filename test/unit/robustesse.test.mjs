import { fakeCtx } from "./env.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createSim } from "../../public/js/game/sim.js";
import { STEP } from "../../public/js/game/field.js";

const { savedQuality, createScene, dealer } = await import("../../public/js/app/scene.js");
const { BODIES, PASSERS } = await import("../../public/js/app/planets.js");

test("netteté baissée (téléphone lent, ou iPhone en économie d'énergie à 30 images par seconde) : gardée 12 h, puis le jeu remesure", () => {
  const now = Date.UTC(2026, 10, 7, 21);
  assert.equal(savedQuality("3:" + (now - 3600 * 1000), now), 3);
  assert.equal(savedQuality("3:" + (now - 13 * 3600 * 1000), now), 0);
  assert.equal(savedQuality("3", now), 0);
  assert.equal(savedQuality(null, now), 0);
  assert.equal(savedQuality("9:" + now, now), 3);
  assert.equal(savedQuality("1.5:" + now, now), 1);
  assert.equal(savedQuality("x:" + now, now), 0);
});

test("téléphone de 2 Go ou moins : le jeu démarre moins net", () => {
  const canvas = () => ({ width: 0, height: 0, getContext: () => fakeCtx().ctx });
  const width = (memory) => {
    Object.defineProperty(navigator, "deviceMemory", { value: memory, configurable: true });
    const cv = canvas();
    createScene(cv, canvas());
    delete navigator.deviceMemory;
    return cv.width;
  };
  Object.assign(window, { innerWidth: 400, innerHeight: 800, devicePixelRatio: 3, matchMedia: () => ({ matches: false }) });
  assert.equal(width(2), 600);
  assert.equal(width(4), 800);
  assert.equal(width(undefined), 800);
});

test("partie lancée avec une hauteur invalide (fenêtre de 0 px) : la tartine part d'une vraie place et peut mourir", () => {
  let seed = 7;
  const sim = createSim(() => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), { y: NaN });
  assert.ok(Number.isFinite(sim.state.toast.y));
  for (let i = 0; i < 120 * 120 && !sim.state.dead; i++) sim.step(STEP, 0, 0);
  assert.ok(sim.state.dead);
});

test("fenêtre de 0 px de haut puis agrandie : les planètes reviennent, affichées et touchables", () => {
  const listen = window.addEventListener;
  let grow = null;
  Object.assign(window, { innerWidth: 390, innerHeight: 0, devicePixelRatio: 1, matchMedia: () => ({ matches: false }) });
  window.addEventListener = (type, fn) => (type === "resize" ? (grow = fn) : listen(type, fn));
  const canvas = () => ({ width: 0, height: 0, getContext: () => fakeCtx().ctx });
  const scene = createScene(canvas(), canvas());
  window.addEventListener = listen;
  for (let i = 0; i < 60; i++) scene.update(STEP, 1, false);
  window.innerHeight = 844;
  grow();
  for (let i = 0; i < 60; i++) scene.update(STEP, 1, false);
  const hits = [];
  for (const x of [0.22 * 390, 0.8 * 390]) for (let y = 0; y < 844; y += 4) if (scene.bodyAt(x, y)) hits.push(y);
  assert.ok(hits.length > 0);
});

function offlineWorker(cached) {
  const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  const handlers = {};
  const self = { location: { href: "https://jeu.test/sw.js?v=1.0.0", origin: "https://jeu.test" }, addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim: async () => {} } };
  const caches = { open: async () => ({ put() {} }), match: async (req) => cached[typeof req === "string" ? req : new URL(req.url).pathname] };
  new Function("self", "caches", "fetch", source)(self, caches, async () => { throw new TypeError("Failed to fetch"); });
  return (path, mode = "navigate") => {
    let answer = null;
    handlers.fetch({ request: { method: "GET", url: "https://jeu.test" + path, mode }, respondWith: (p) => { answer = p; }, waitUntil() {} });
    return answer;
  };
}

test("cache hors ligne : seul le jeu retombe sur sa page gardée, jamais l'écran géant, /confidentialite, /depart ni une autre page", async () => {
  const game = new Response("jeu"), screen = new Response("écran");
  assert.equal(await offlineWorker({ "/": game, "/ecran": screen })("/ecran"), screen);
  for (const path of ["/ecran", "/confidentialite", "/depart", "/lien"]) assert.equal((await offlineWorker({ "/": game })(path)).type, "error", path);
  assert.equal(await offlineWorker({ "/": game })("/?diag=son"), game);
});

test("cache hors ligne : la copie d'un fichier est attendue jusqu'au bout, et un stockage plein ne remonte pas d'erreur", async () => {
  const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  for (const full of [false, true]) {
    const handlers = {}, waits = [], kept = [];
    const self = { location: { href: "https://jeu.test/sw.js?v=1.0.0", origin: "https://jeu.test" }, addEventListener: (type, fn) => { handlers[type] = fn; } };
    const put = async (req) => {
      await new Promise((ok) => setTimeout(ok, 20));
      if (full) throw new DOMException("plein", "QuotaExceededError");
      kept.push(req.url);
    };
    new Function("self", "caches", "fetch", source)(self, { open: async () => ({ put }), match: async () => undefined }, async () => new Response("neuf"));
    let answer = null;
    handlers.fetch({ request: { method: "GET", url: "https://jeu.test/style.css", mode: "no-cors" }, respondWith: (p) => { answer = p; }, waitUntil: (p) => waits.push(p) });
    assert.equal(await (await answer).text(), "neuf");
    for (let i = 0; i < waits.length; i++) await waits[i];
    assert.deepEqual(kept, full ? [] : ["https://jeu.test/style.css"]);
  }
});

test("cache hors ligne : l'admin et ses scripts passent toujours par le réseau, jamais par une vieille copie", () => {
  const ask = offlineWorker({});
  assert.equal(ask("/js/admin/admin.js", "same-origin"), null);
  assert.equal(ask("/admin"), null);
  assert.notEqual(ask("/js/app/main.js", "same-origin"), null);
});

test("cache hors ligne : un fichier ou un bruitage raté pendant l'installation n'empêche pas de garder les autres, bruitages compris", async () => {
  const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  const shell = JSON.parse(source.match(/const SHELL = (\[[\s\S]*?\]);/)[1]);
  const stored = new Set(), tries = new Map(), handlers = {};
  const fails = (url) => url === "/js/app/main.js" || url === "/sfx/near.mp3" || (url === "/style.css" && tries.get(url) === 1);
  const cache = { async put(url) { stored.add(url); } };
  const fetch = async (url) => {
    tries.set(url, (tries.get(url) || 0) + 1);
    if (fails(url)) throw new TypeError("Failed to fetch");
    return new Response("ok");
  };
  const self = { location: { href: "https://jeu.test/sw.js?v=1.0.0" }, addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim: async () => {} } };
  new Function("self", "caches", "fetch", source)(self, { open: async () => cache }, fetch);
  let done = null;
  handlers.install({ waitUntil: (p) => { done = p; } });
  await done;
  assert.deepEqual(shell.filter((url) => !stored.has(url)), ["/js/app/main.js"]);
  assert.deepEqual(["/sfx/start.mp3", "/sfx/near.mp3", "/sfx/death.mp3", "/sfx/record.mp3", "/sfx/first.mp3"].filter((url) => stored.has(url)), ["/sfx/start.mp3", "/sfx/death.mp3", "/sfx/record.mp3", "/sfx/first.mp3"]);
});

test("cache hors ligne : une réponse d'erreur pendant l'installation est lâchée aussitôt, sinon elle garde une connexion et l'installation ne finit plus", async () => {
  const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
  const stored = new Set(), dropped = [], handlers = {};
  const cache = { async put(url) { stored.add(url); } };
  const fetch = async (url) => {
    if (!url.startsWith("/sfx/")) return new Response("ok");
    return new Response(new ReadableStream({ pull() {}, cancel() { dropped.push(url); } }), { status: 404 });
  };
  const self = { location: { href: "https://jeu.test/sw.js?v=1.0.0" }, addEventListener: (type, fn) => { handlers[type] = fn; }, skipWaiting() {}, clients: { claim: async () => {} } };
  new Function("self", "caches", "fetch", source)(self, { open: async () => cache }, fetch);
  let done = null;
  handlers.install({ waitUntil: (p) => { done = p; } });
  await done;
  const sfx = ["/sfx/start.mp3", "/sfx/near.mp3", "/sfx/death.mp3", "/sfx/record.mp3", "/sfx/first.mp3"];
  assert.deepEqual(sfx.filter((url) => stored.has(url)), []);
  assert.deepEqual([...new Set(dropped)].sort(), [...sfx].sort());
  assert.equal(dropped.length, 2 * sfx.length);
  assert.ok(stored.has("/") && stored.has("/js/ecran/ecran.js"));
});

test("planètes normales : toutes vues avant d'en revoir une, et jamais deux du même genre d'affilée tant qu'il en reste d'autres", () => {
  const list = BODIES.normal, next = dealer(list, 2, (b) => b.kin), last = [];
  for (let tour = 0; tour < 300; tour++) {
    const left = new Set(list);
    while (left.size) {
      const b = next(), others = [...left].filter((p) => !last.includes(p.kin));
      assert.ok(left.delete(b), "planète déjà vue dans ce tour");
      assert.ok(!others.length || others.includes(b), `${last.join(", ")} puis ${b.kin}`);
      last.push(b.kin);
      if (last.length > 2) last.shift();
    }
  }
});

test("planètes normales : chacune a un genre, et aucun genre ne dépasse un tiers", () => {
  const count = {};
  for (const { kin } of BODIES.normal) count[kin] = (count[kin] || 0) + 1;
  assert.ok(!("undefined" in count));
  assert.ok(Math.max(...Object.values(count)) <= BODIES.normal.length / 3);
});

test("surprises du ciel : celles déjà touchées laissent la place aux manquantes, puis toutes reviennent", () => {
  const touched = new Set(["a", "b"]), next = dealer(["a", "b", "c", "d", "canette"], 1, (b) => b, (b) => touched.has(b));
  const seen = (n) => new Set(Array.from({ length: n }, next));
  assert.deepEqual([...seen(30)].sort(), ["c", "canette", "d"]);
  touched.add("c");
  assert.deepEqual([...seen(30)].sort(), ["canette", "d"]);
  for (let i = 0; i < 50; i++) {
    const gone = new Set(), deal = dealer(["a", "b", "c", "d"], 1, (b) => b, (b) => gone.has(b));
    const first = deal(), other = first === "a" ? "b" : "a";
    gone.add(first).add(other);
    assert.ok(!gone.has(deal()) && !gone.has(deal()), "touchée en cours de tour");
  }
  const all = dealer(["a", "b"], 1, (b) => b, () => true);
  assert.deepEqual(new Set(Array.from({ length: 10 }, all)), new Set(["a", "b"]));
});

for (const reduce of [false, true]) {
  test(`père Noël, soucoupe et Tesla touchables ${reduce ? "avec les animations réduites, sans traverser l'écran" : "en traversant l'écran"}`, () => {
    Object.assign(window, { innerWidth: 390, innerHeight: 844, devicePixelRatio: 1, matchMedia: () => ({ matches: reduce }) });
    const canvas = () => ({ width: 0, height: 0, getContext: () => fakeCtx().ctx });
    const scene = createScene(canvas(), canvas()), found = new Set(), places = {};
    for (let i = 0; i < 4000 && found.size < 3; i++) {
      scene.update(1, 0, false);
      for (let x = 0; x < 390; x += 26) for (let y = 0; y < 844; y += 26) {
        const key = scene.bodyAt(x, y)?.key;
        if (!Object.hasOwn(PASSERS, key) || !["santa", "saucer", "tesla"].includes(key)) continue;
        found.add(key);
        (places[key] ||= new Set()).add(x);
      }
    }
    assert.deepEqual([...found].sort(), ["santa", "saucer", "tesla"]);
    if (reduce) for (const xs of Object.values(places)) assert.ok(Math.max(...xs) - Math.min(...xs) < 200, "immobile");
  });
}

test("ciel du jeu : une étoile filante et une planète déjà touchées ne repassent pas tant qu'il en manque", () => {
  Object.assign(window, { innerWidth: 390, innerHeight: 844, devicePixelRatio: 1, matchMedia: () => ({ matches: false }) });
  const canvas = () => ({ width: 0, height: 0, getContext: () => fakeCtx().ctx });
  const scene = createScene(canvas(), canvas(), (key) => ["santa", "saucer", "egg", "pirate", "toaster"].includes(key)), found = new Set();
  for (let i = 0; i < 12000; i++) {
    scene.update(1, 0.5, false);
    if (i % 2) for (let x = 0; x < 390; x += 39) for (let y = 40; y < 844; y += 60) found.add(scene.bodyAt(x, y)?.key);
  }
  for (const key of ["tesla", "pumpkin"]) assert.ok(found.has(key), key);
  for (const key of ["santa", "saucer", "egg", "pirate", "toaster"]) assert.ok(!found.has(key), key);
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "./d1.mjs";

const { encrypt, cleanSub, vapid, deliver, fromB64, toB64 } = await import(new URL("../../src/push.ts", import.meta.url).href);
const { subscribe, unsubscribe, overtaken, tick, QUIET_MS, OPEN_WINDOW_MS, RESULTS_AFTER_MS, BATCH } = await import(new URL("../../src/routes/push.ts", import.meta.url).href);
const { finishRun } = await import(new URL("../../src/routes/runs.ts", import.meta.url).href);
const { logoutOthers } = await import(new URL("../../src/routes/link.ts", import.meta.url).href);
const { sha256 } = await import(new URL("../../src/security.ts", import.meta.url).href);
const { forgetCaches } = await import(new URL("../../src/db.ts", import.meta.url).href);

const RFC = {
  plaintext: "V2hlbiBJIGdyb3cgdXAsIEkgd2FudCB0byBiZSBhIHdhdGVybWVsb24",
  asPrivate: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw",
  asPublic: "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
  uaPublic: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4",
  salt: "DGv6ra1nlYgDCS1FRnbzlw",
  auth: "BTBZMqHH6r4Tts7J_aSIgg",
  cek: "oIhVW04MRdy2XN9CiKLxTg",
  nonce: "4h_95klXJ5E_qnoN",
  header: "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8",
};
const NOW = 1_800_000_000_000, TOKEN = "e".repeat(48), OTHER = "f".repeat(48);
const ENDPOINT = "https://fcm.googleapis.com/fcm/send/abc";
const SUB = { endpoint: ENDPOINT, keys: { p256dh: RFC.uaPublic, auth: RFC.auth } };

async function asKeys() {
  const pub = fromB64(RFC.asPublic);
  const jwk = { kty: "EC", crv: "P-256", x: toB64(pub.slice(1, 33)), y: toB64(pub.slice(33)), ext: true };
  const params = { name: "ECDH", namedCurve: "P-256" };
  return {
    privateKey: await crypto.subtle.importKey("jwk", { ...jwk, d: RFC.asPrivate }, params, false, ["deriveBits"]),
    publicKey: await crypto.subtle.importKey("jwk", jwk, params, true, []),
  };
}

async function vapidKeys() {
  const pair = await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"]);
  const pub = new Uint8Array(await crypto.subtle.exportKey("raw", pair.publicKey));
  return { VAPID_PUBLIC: toB64(pub), VAPID_PRIVATE: (await crypto.subtle.exportKey("jwk", pair.privateKey)).d, verify: pair.publicKey };
}

test("push : le chiffrement suit l'exemple de la RFC 8291 à l'octet près", async () => {
  const out = await encrypt(fromB64(RFC.plaintext), fromB64(RFC.uaPublic), fromB64(RFC.auth), { keys: await asKeys(), salt: fromB64(RFC.salt) });
  assert.equal(toB64(out.slice(0, 86)), RFC.header);
  const key = await crypto.subtle.importKey("raw", fromB64(RFC.cek), "AES-GCM", false, ["decrypt"]);
  const plain = new Uint8Array(await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(RFC.nonce) }, key, out.slice(86)));
  assert.equal(toB64(plain.slice(0, -1)), RFC.plaintext);
  assert.equal(plain.at(-1), 2);
});

test("push : abonnement accepté seulement vers un service de push connu, clés au bon format", () => {
  assert.deepEqual(cleanSub(SUB), { endpoint: ENDPOINT, p256dh: RFC.uaPublic, auth: RFC.auth });
  for (const endpoint of ["https://web.push.apple.com/abc", "https://updates.push.services.mozilla.com/wpush/v2/x", "https://wns2-par02p.notify.windows.com/w/?token=x"]) assert.ok(cleanSub({ ...SUB, endpoint }), endpoint);
  for (const endpoint of ["http://fcm.googleapis.com/x", "https://exemple.fr/x", "https://fcm.googleapis.com.exemple.fr/x", "https://fcm.googleapis.com:8443/x", "https://a:b@fcm.googleapis.com/x", "pas une adresse", 3, "https://fcm.googleapis.com/" + "x".repeat(1100)]) {
    assert.equal(cleanSub({ ...SUB, endpoint }), null, String(endpoint).slice(0, 60));
  }
  assert.equal(cleanSub({ endpoint: ENDPOINT, keys: { p256dh: RFC.auth, auth: RFC.auth } }), null);
  assert.equal(cleanSub({ endpoint: ENDPOINT, keys: { p256dh: RFC.uaPublic, auth: RFC.uaPublic } }), null);
  assert.equal(cleanSub({ endpoint: ENDPOINT, keys: { p256dh: "!!!", auth: RFC.auth } }), null);
  assert.equal(cleanSub({ endpoint: ENDPOINT }), null);
  assert.equal(cleanSub(null), null);
});

test("push : jeton VAPID signé ES256 pour l'origine du service, clé publique jointe", async () => {
  const keys = await vapidKeys();
  const header = await vapid(keys, ENDPOINT, NOW);
  const [, jwt, k] = header.match(/^vapid t=([^,]+), k=(.+)$/);
  assert.equal(k, keys.VAPID_PUBLIC);
  const [head, body, sig] = jwt.split(".");
  const claims = JSON.parse(Buffer.from(body, "base64url"));
  assert.equal(claims.aud, "https://fcm.googleapis.com");
  assert.equal(claims.exp, NOW / 1000 + 12 * 3600);
  assert.match(claims.sub, /^https:\/\//);
  const ok = await crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, keys.verify, fromB64(sig), new TextEncoder().encode(head + "." + body));
  assert.ok(ok);
  assert.equal(await vapid(keys, ENDPOINT + "/autre", NOW + 3600000), header);
  assert.notEqual(await vapid(keys, ENDPOINT, NOW + 7 * 3600000), header);
  assert.notEqual(await vapid(keys, "https://web.push.apple.com/x", NOW), header);
  const other = await vapidKeys();
  assert.match(await vapid(other, ENDPOINT, NOW), new RegExp("k=" + other.VAPID_PUBLIC + "$"));
});

function pushService(t, status = () => 201) {
  const calls = [];
  t.mock.method(globalThis, "fetch", async (url, init) => {
    calls.push({ url: String(url), headers: init.headers, size: init.body.length });
    return new Response(null, { status: status(String(url)) });
  });
  return calls;
}

test("push : envoi chiffré, abonnement disparu (404, 410) signalé, autre erreur gardée", async (t) => {
  const env = await vapidKeys(), sub = cleanSub(SUB), message = { title: "Soirée", body: "Coucou", tag: "soiree", ttl: 60 };
  let code = 201;
  const calls = pushService(t, () => code);
  assert.equal(await deliver(env, sub, message, NOW), "ok");
  assert.equal(calls[0].url, ENDPOINT);
  assert.equal(calls[0].headers["content-encoding"], "aes128gcm");
  assert.equal(calls[0].headers.ttl, "60");
  assert.ok(calls[0].size > 86 + 16);
  for (const [status, want] of [[410, "gone"], [404, "gone"], [500, "failed"], [429, "failed"]]) {
    code = status;
    assert.equal(await deliver(env, sub, message, NOW), want, String(status));
  }
});

test("podium : seuls les joueurs du podium qui reculent sont prévenus", () => {
  const row = (id, best) => ({ id, pseudo: id, best, at: 1 });
  const before = [row("a", 900), row("b", 800), row("c", 700), row("d", 600), row("e", 500)];
  assert.deepEqual(overtaken(before, row("e", 850)), [{ id: "b", from: 2, to: 3 }, { id: "c", from: 3, to: 4 }]);
  assert.deepEqual(overtaken(before, row("b", 950)), [{ id: "a", from: 1, to: 2 }]);
  assert.deepEqual(overtaken(before, row("d", 650)), []);
  assert.deepEqual(overtaken(before, row("a", 990)), []);
  assert.deepEqual(overtaken([], row("a", 10)), []);
});

async function setup(t, push = true) {
  forgetCaches();
  t.mock.method(Date, "now", () => NOW);
  const DB = database();
  const env = { DB, APP_VERSION: "dev", APP_PREVIOUS: "", LIVE: { idFromName: () => "ecrans", get: () => ({ tell: async () => {} }) }, ...(push ? await vapidKeys() : {}) };
  for (const [id, token] of [["lou", TOKEN], ["max", OTHER]]) {
    DB.db.prepare("INSERT INTO profiles (id, pseudo, pseudo_key, token, created_at) VALUES (?, ?, ?, ?, 0)").run(id, id[0].toUpperCase() + id.slice(1), id, "jeton-" + id);
    DB.db.prepare("INSERT INTO sessions (token_hash, player_id, created_at) VALUES (?, ?, 0)").run(await sha256(token), id);
  }
  return env;
}

const put = (env, body, token = TOKEN) => subscribe({
  req: new Request("http://jeu.test/api/me/push", { method: "PUT", headers: { authorization: "Bearer " + token, "x-app-version": "dev" }, body: JSON.stringify(body) }),
  env,
  params: [],
});
const subs = (env) => env.DB.db.prepare("SELECT token_hash, endpoint, told_event FROM push_subs ORDER BY endpoint").all();
const addEvent = (env, id, opensAt, closesAt) => env.DB.db.prepare("INSERT INTO events (id, name, opens_at, closes_at, created_at) VALUES (?, ?, ?, ?, 0)").run(id, "Soirée #" + id, opensAt, closesAt);

test("abonnement : sans clés VAPID la route n'existe pas", async (t) => {
  const env = await setup(t, false);
  assert.equal((await put(env, SUB)).status, 404);
});

test("abonnement : un par appareil, une adresse de push ne sert qu'à un appareil", async (t) => {
  const env = await setup(t);
  assert.equal((await put(env, { ...SUB, endpoint: "https://exemple.fr/x" })).status, 400);
  assert.equal((await put(env, SUB, "z".repeat(48))).status, 401);
  assert.equal((await put(env, SUB)).status, 201);
  assert.equal((await put(env, { ...SUB, endpoint: ENDPOINT + "2" })).status, 201);
  assert.deepEqual(subs(env).map((s) => s.endpoint), [ENDPOINT + "2"]);
  assert.equal((await put(env, { ...SUB, endpoint: ENDPOINT + "2" }, OTHER)).status, 201);
  assert.deepEqual(subs(env).map((s) => s.token_hash), [await sha256(OTHER)]);
  const res = await unsubscribe({ req: new Request("http://jeu.test/api/me/push", { method: "DELETE", headers: { authorization: "Bearer " + OTHER, "x-app-version": "dev" } }), env, params: [] });
  assert.equal(res.status, 200);
  assert.deepEqual(subs(env), []);
});

test("abonnement pris pendant une soirée : pas d'annonce d'ouverture pour celle-ci", async (t) => {
  const env = await setup(t);
  addEvent(env, 7, NOW - 60000, NOW + 3600000);
  await put(env, SUB);
  assert.equal(subs(env)[0].told_event, 7);
  const calls = pushService(t);
  await tick(env, NOW);
  assert.equal(calls.length, 0);
});

test("ouverture de soirée : chaque appareil abonné prévenu une fois, retirés exclus, et pas au-delà de 30 min", async (t) => {
  const env = await setup(t);
  await put(env, SUB);
  await put(env, { ...SUB, endpoint: ENDPOINT + "2" }, OTHER);
  env.DB.db.prepare("UPDATE profiles SET banned = 1 WHERE id = 'max'").run();
  addEvent(env, 3, NOW + 60000, NOW + 3600000);
  const calls = pushService(t);
  await tick(env, NOW);
  assert.equal(calls.length, 0);
  await tick(env, NOW + 60000);
  assert.deepEqual(calls.map((c) => c.url), [ENDPOINT]);
  await tick(env, NOW + 120000);
  assert.equal(calls.length, 1);
  env.DB.db.prepare("UPDATE profiles SET banned = 0 WHERE id = 'max'").run();
  await tick(env, NOW + 60000 + OPEN_WINDOW_MS);
  assert.equal(calls.length, 1);
});

test("ouverture de soirée : au plus un lot par minute, la suite à la minute suivante", async (t) => {
  const env = await setup(t);
  addEvent(env, 3, NOW, NOW + 3600000);
  for (let i = 0; i < BATCH + 5; i++) {
    const token = String(i).padStart(48, "0");
    env.DB.db.prepare("INSERT INTO sessions (token_hash, player_id, created_at) VALUES (?, 'lou', 0)").run(await sha256(token));
    env.DB.db.prepare("INSERT INTO push_subs (token_hash, endpoint, p256dh, auth, created_at) VALUES (?, ?, ?, ?, 0)").run(await sha256(token), ENDPOINT + i, RFC.uaPublic, RFC.auth);
  }
  const calls = pushService(t);
  await tick(env, NOW + 1000);
  assert.equal(calls.length, BATCH);
  await tick(env, NOW + 61000);
  assert.equal(calls.length, BATCH + 5);
  assert.equal(new Set(calls.map((c) => c.url)).size, BATCH + 5);
});

test("abonnement disparu chez le service de push : effacé", async (t) => {
  const env = await setup(t);
  await put(env, SUB);
  addEvent(env, 3, NOW, NOW + 3600000);
  pushService(t, () => 410);
  await tick(env, NOW + 1000);
  assert.deepEqual(subs(env), []);
});

test("fin de soirée : le podium reçoit son résultat une seule fois, après la marge", async (t) => {
  const env = await setup(t);
  await put(env, SUB);
  await put(env, { ...SUB, endpoint: ENDPOINT + "2" }, OTHER);
  addEvent(env, 4, NOW - 7200000, NOW);
  env.DB.db.prepare("INSERT INTO entries (event_id, player_id, best, best_at, run_count) VALUES (4, 'lou', 500, 1, 1), (4, 'max', 900, 2, 1)").run();
  const calls = pushService(t);
  await tick(env, NOW + RESULTS_AFTER_MS - 1000);
  assert.equal(calls.length, 0);
  await tick(env, NOW + RESULTS_AFTER_MS);
  assert.deepEqual(calls.map((c) => c.url).sort(), [ENDPOINT, ENDPOINT + "2"]);
  await tick(env, NOW + RESULTS_AFTER_MS + 60000);
  assert.equal(calls.length, 2);
});

test("fin de soirée vieille de plus d'une heure : rien n'est envoyé", async (t) => {
  const env = await setup(t);
  await put(env, SUB);
  addEvent(env, 4, NOW - 9000000, NOW - 3700000);
  env.DB.db.prepare("INSERT INTO entries (event_id, player_id, best, best_at, run_count) VALUES (4, 'lou', 500, 1, 1)").run();
  const calls = pushService(t);
  await tick(env, NOW);
  assert.equal(calls.length, 0);
});

test("dépassé sur le podium : prévenu à la fin de la partie, pas plus d'une fois en 2 min", async (t) => {
  const env = await setup(t);
  addEvent(env, 1, NOW - 3600000, NOW + 3600000);
  await put(env, SUB);
  env.DB.db.prepare("INSERT INTO entries (event_id, player_id, best, best_at, run_count) VALUES (1, 'lou', 500, 1, 1)").run();
  const calls = pushService(t), waits = [];
  const play = async (run, score) => {
    env.DB.db.prepare("INSERT INTO runs (id, player_id, event_id, started_at) VALUES (?, 'max', 1, ?)").run(run, NOW - 60000);
    forgetCaches();
    const res = await finishRun({
      req: new Request("http://jeu.test/api/runs/" + run, { method: "POST", headers: { authorization: "Bearer " + OTHER }, body: JSON.stringify({ score }) }),
      env,
      params: [run],
      exec: { waitUntil: (p) => waits.push(p) },
    });
    assert.equal(res.status, 200);
    await Promise.all(waits);
  };
  await play("p1", 600);
  assert.deepEqual(calls.map((c) => c.url), [ENDPOINT]);
  env.DB.db.prepare("UPDATE entries SET best = 700 WHERE player_id = 'lou'").run();
  await play("p2", 800);
  assert.equal(calls.length, 1);
  env.DB.db.prepare("UPDATE push_subs SET pushed_at = ?").run(NOW - QUIET_MS);
  env.DB.db.prepare("UPDATE entries SET best = 900 WHERE player_id = 'lou'").run();
  await play("p3", 1000);
  assert.equal(calls.length, 2);
});

test("dépassé : un joueur déjà sur le podium qui monte ne prévient que ceux qu'il passe", async (t) => {
  const env = await setup(t);
  addEvent(env, 1, NOW - 3600000, NOW + 3600000);
  env.DB.db.prepare("INSERT INTO profiles (id, pseudo, pseudo_key, token, created_at) VALUES ('zoe', 'Zoe', 'zoe', 'jeton-zoe', 0)").run();
  env.DB.db.prepare("INSERT INTO sessions (token_hash, player_id, created_at) VALUES (?, 'zoe', 0)").run(await sha256("g".repeat(48)));
  await put(env, SUB);
  await put(env, { ...SUB, endpoint: ENDPOINT + "zoe" }, "g".repeat(48));
  env.DB.db.prepare("INSERT INTO entries (event_id, player_id, best, best_at, run_count) VALUES (1, 'lou', 900, 1, 1), (1, 'max', 800, 2, 1), (1, 'zoe', 700, 3, 1)").run();
  env.DB.db.prepare("INSERT INTO runs (id, player_id, event_id, started_at) VALUES ('p1', 'max', 1, ?)").run(NOW - 60000);
  const calls = pushService(t), waits = [];
  const res = await finishRun({
    req: new Request("http://jeu.test/api/runs/p1", { method: "POST", headers: { authorization: "Bearer " + OTHER }, body: JSON.stringify({ score: 950 }) }),
    env,
    params: ["p1"],
    exec: { waitUntil: (p) => waits.push(p) },
  });
  assert.equal(res.status, 200);
  await Promise.all(waits);
  assert.deepEqual(calls.map((c) => c.url), [ENDPOINT]);
});

test("déconnecter les autres : leurs abonnements partent avec eux", async (t) => {
  const env = await setup(t);
  env.DB.db.prepare("INSERT INTO sessions (token_hash, player_id, created_at) VALUES (?, 'lou', 0)").run(await sha256("g".repeat(48)));
  await put(env, SUB);
  await put(env, { ...SUB, endpoint: ENDPOINT + "2" }, "g".repeat(48));
  const res = await logoutOthers({ req: new Request("http://jeu.test/api/me/devices", { method: "DELETE", headers: { authorization: "Bearer " + TOKEN, "x-app-version": "dev" } }), env, params: [] });
  assert.equal((await res.json()).removed, 1);
  assert.deepEqual(subs(env).map((s) => s.endpoint), [ENDPOINT]);
});

test("abonnement d'une session disparue : jamais servi, effacé au ménage de l'heure", async (t) => {
  const env = await setup(t);
  await put(env, SUB);
  env.DB.db.prepare("DELETE FROM sessions WHERE player_id = 'lou'").run();
  addEvent(env, 3, NOW, NOW + 3600000);
  const calls = pushService(t);
  await tick(env, NOW + 120000);
  assert.equal(calls.length, 0);
  assert.equal(subs(env).length, 1);
  await tick(env, NOW + 3600000);
  assert.deepEqual(subs(env), []);
});

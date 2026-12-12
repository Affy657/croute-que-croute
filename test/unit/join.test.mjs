import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "./d1.mjs";

const { join, checkPseudo } = await import(new URL("../../src/routes/player.ts", import.meta.url).href);
const { forgetCaches } = await import(new URL("../../src/db.ts", import.meta.url).href);
const { sha256 } = await import(new URL("../../src/security.ts", import.meta.url).href);

const NOW = 1_800_000_000_000, HOUR = 3600000, PHONE = "a".repeat(32), OTHER = "b".repeat(32);

function setup(t, joined, age = 1000) {
  forgetCaches();
  t.mock.method(Date, "now", () => NOW);
  const DB = database();
  const add = DB.db.prepare("INSERT INTO profiles (id, pseudo, pseudo_key, token, created_at) VALUES (?, ?, ?, ?, ?)");
  for (let i = 0; i < joined; i++) add.run("p" + i, "Joueur" + i, "joueur" + i, "jeton" + i, NOW - age);
  return { DB, APP_VERSION: "dev", APP_PREVIOUS: "", LIVE: { idFromName: () => "ecrans", get: () => ({ tell: async () => {} }) } };
}

const ask = (env, pseudo, clientId = OTHER) => join({
  req: new Request("http://local/api/join", { method: "POST", headers: { "content-type": "application/json", "x-app-version": "dev" }, body: JSON.stringify({ pseudo, clientId }) }),
  env,
});

const created = (env) => env.DB.db.prepare("SELECT COUNT(*) AS n FROM profiles").get().n;

test("nouveaux comptes : au 500e de l'heure, le suivant est freiné avec le message habituel", async (t) => {
  const env = setup(t, 500);
  const r = await ask(env, "Neuf");
  assert.equal(r.status, 429);
  assert.match((await r.json()).error, /Doucement/);
  assert.equal(created(env), 500);
});

test("nouveaux comptes : juste sous le plafond, l'inscription passe", async (t) => {
  const env = setup(t, 499);
  assert.equal((await ask(env, "Neuf")).status, 201);
  assert.equal(created(env), 500);
});

test("nouveaux comptes : ceux de plus d'une heure ne comptent plus", async (t) => {
  const env = setup(t, 500, HOUR + 1);
  assert.equal((await ask(env, "Neuf")).status, 201);
});

test("nouveaux comptes : plafond atteint, un joueur qui retrouve son pseudo sur son téléphone passe", async (t) => {
  const env = setup(t, 500);
  env.DB.db.prepare("INSERT INTO sessions (token_hash, player_id, client_hash, created_at) VALUES ('ancienne', 'p0', ?, 0)").run(await sha256(PHONE));
  const r = await ask(env, "Joueur0", PHONE);
  assert.equal(r.status, 200);
  assert.equal((await r.json()).pseudo, "Joueur0");
});

test("nouveaux comptes : le plafond n'est relu en base qu'une fois par 10 s", async (t) => {
  const env = setup(t, 500);
  const real = env.DB.prepare;
  let reads = 0;
  env.DB.prepare = (sql) => {
    if (sql.includes("profiles_joined")) reads++;
    return real(sql);
  };
  assert.equal((await ask(env, "Neuf")).status, 429);
  assert.equal((await ask(env, "Neuve")).status, 429);
  assert.equal(reads, 1);
});

const check = (env, pseudo, clientId = OTHER) => checkPseudo({
  req: new Request("http://local/api/pseudo", { method: "POST", headers: { "content-type": "application/json", "x-app-version": "dev" }, body: JSON.stringify({ pseudo, clientId }) }),
  env,
});

test("pseudo pris : l'inscription refusée propose jusqu'à 3 variantes libres", async (t) => {
  const env = setup(t, 3);
  env.DB.db.prepare("INSERT INTO profiles (id, pseudo, pseudo_key, token, created_at) VALUES ('x', 'Joueur02', 'joueur02', 'j', 0)").run();
  const r = await ask(env, "joueur0");
  assert.equal(r.status, 409);
  const body = await r.json();
  assert.match(body.error, /déjà pris/);
  assert.equal(body.suggestions.length, 3);
  assert.ok(!body.suggestions.includes("joueur02"));
  for (const s of body.suggestions) assert.equal((await ask(env, s)).status, 201);
});

test("pseudo pris : une variante d'un pseudo de 16 caractères reste à 16", async (t) => {
  const env = setup(t, 0);
  await ask(env, "a".repeat(16), PHONE);
  const body = await (await ask(env, "A".repeat(16))).json();
  assert.ok(body.suggestions.length > 0);
  for (const s of body.suggestions) assert.ok(s.length <= 16, s);
});

test("vérification : pseudo libre, pris avec variantes, ou retrouvé sur ce téléphone", async (t) => {
  const env = setup(t, 1);
  assert.deepEqual(await (await check(env, "Neuf")).json(), { pseudo: "Neuf", free: true });
  const taken = await (await check(env, "JOUEUR0")).json();
  assert.equal(taken.free, false);
  assert.equal(taken.suggestions.length, 3);
  env.DB.db.prepare("INSERT INTO sessions (token_hash, player_id, client_hash, created_at) VALUES ('ancienne', 'p0', ?, 0)").run(await sha256(PHONE));
  assert.deepEqual(await (await check(env, "JOUEUR0", PHONE)).json(), { pseudo: "Joueur0", free: true, mine: true });
  assert.equal(created(env), 1);
});

test("vérification et inscription : le caractère refusé est nommé", async (t) => {
  const env = setup(t, 0);
  for (const r of [await check(env, "Lou🍞"), await ask(env, "Lou🍞")]) {
    assert.equal(r.status, 400);
    assert.match((await r.json()).error, /🍞/);
  }
});

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { database } from "./d1.mjs";

const { board, screen } = await import(new URL("../../src/routes/board.ts", import.meta.url).href);
const { finishRun } = await import(new URL("../../src/routes/runs.ts", import.meta.url).href);
const { eventRanking, generalRanking, forgetCaches } = await import(new URL("../../src/db.ts", import.meta.url).href);
const { sha256 } = await import(new URL("../../src/security.ts", import.meta.url).href);
const { removeFromEvent, players } = await import(new URL("../../src/routes/admin.ts", import.meta.url).href);
const { mergeInto } = await import(new URL("../../src/routes/link.ts", import.meta.url).href);
const { card } = await import(new URL("../../src/routes/card.ts", import.meta.url).href);

const NOW = 1_800_000_000_000, LOU = "c".repeat(48), MAX = "d".repeat(48);

function setup(t, withEvent = true) {
  forgetCaches();
  const clock = { now: NOW };
  t.mock.method(Date, "now", () => clock.now);
  const DB = database();
  if (withEvent) DB.db.prepare("INSERT INTO events (id, name, opens_at, closes_at, created_at) VALUES (1, 'Soirée', ?, ?, 0)").run(NOW - 3600000, NOW + 3600000);
  return { DB, clock, APP_VERSION: "dev", APP_PREVIOUS: "", LIVE: { idFromName: () => "ecrans", get: () => ({ tell: async () => {} }) } };
}

const add = (env, id, best = 0, at = null, pc = 0) =>
  env.DB.db.prepare("INSERT INTO profiles (id, pseudo, pseudo_key, token, created_at, best, best_at, pc_best, pc_best_at) VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?)").run(id, id, id, "jeton-" + id, best, at, pc, pc ? at : null);

const enter = (env, id, best, at) =>
  env.DB.db.prepare("INSERT INTO entries (event_id, player_id, best, best_at, run_count) VALUES (1, ?, ?, ?, 1)").run(id, best, at);

const sign = async (env, id, token) => env.DB.db.prepare("INSERT INTO sessions (token_hash, player_id, created_at) VALUES (?, ?, 0)").run(await sha256(token), id);

const run = (env, id, player) => env.DB.db.prepare("INSERT INTO runs (id, player_id, event_id, started_at) VALUES (?, ?, 1, ?)").run(id, player, NOW - 60000);

const ask = (token) => new Request("http://local/api/board", { headers: token ? { authorization: "Bearer " + token } : {} });
const read = async (env, token) => (await board({ req: ask(token), env })).json();

const finish = (env, id, token, score) => finishRun({
  req: new Request("http://local/api/runs/" + id, { method: "POST", headers: { authorization: "Bearer " + token, "content-type": "application/json" }, body: JSON.stringify({ score }) }),
  env,
  params: [id],
});

const ids = (list) => list.map((r) => r.id);

test("soirée de plus de 1 000 joueurs : liste coupée à 1 000, nombre de joueurs exact, y compris après une partie", async (t) => {
  const env = setup(t);
  for (let i = 1; i <= 1001; i++) {
    add(env, "j" + i);
    enter(env, "j" + i, i + 1000, NOW - 1000);
  }
  add(env, "lou");
  await sign(env, "lou", LOU);
  run(env, "partie", "lou");
  assert.equal((await eventRanking(env, 1)).length, 1000);
  const before = await read(env);
  assert.equal(before.eventCount, 1001);
  assert.equal(before.eventTop.length, 100);
  const body = await (await finish(env, "partie", LOU, 5000)).json();
  assert.equal(body.eventRank, 1);
  assert.equal(body.eventCount >= 1001, true);
});

const showing = async (env, query = "") => (await screen({ req: new Request("http://local/api/ecran" + query), env })).json();

function counting(env) {
  const real = env.DB.prepare;
  const seen = { counts: 0, tops: 0 };
  env.DB.prepare = (sql) => {
    if (sql.includes("COUNT(*)")) seen.counts++;
    if (sql.includes("e.best DESC") && sql.includes("LIMIT ?2")) seen.tops++;
    return real(sql);
  };
  return seen;
}

test("écran Classement : le téléphone affiche les 100 premiers, autant que l'API en envoie", () => {
  const api = Number(readFileSync("src/routes/board.ts", "utf8").match(/const TOP = (\d+);/)[1]);
  const shown = Number(readFileSync("public/js/app/screens.js", "utf8").match(/const BOARD_TOP = (\d+),/)[1]);
  assert.deepEqual([api, shown], [100, 100]);
});

test("écran géant : le nombre de joueurs vient de la liste en mémoire, le top 10 est relu à chaque fois", async (t) => {
  const env = setup(t);
  for (const id of ["lou", "max"]) {
    add(env, id);
    enter(env, id, 500, NOW - 1000);
  }
  const seen = counting(env);
  assert.equal((await showing(env)).count, 2);
  assert.equal((await showing(env)).count, 2);
  assert.equal(seen.counts, 0);
  assert.equal(seen.tops, 2);
});

test("écran géant : nombre de joueurs relu après 10 s", async (t) => {
  const env = setup(t);
  add(env, "lou");
  enter(env, "lou", 500, NOW - 1000);
  assert.equal((await showing(env)).count, 1);
  add(env, "max");
  enter(env, "max", 400, NOW - 500);
  assert.equal((await showing(env)).count, 1);
  env.clock.now += 10001;
  assert.equal((await showing(env)).count, 2);
});

test("classements : chaque ligne porte l'heure de son record", async (t) => {
  const env = setup(t);
  add(env, "lou", 500, 111, 400);
  enter(env, "lou", 300, 222);
  const b = await read(env);
  assert.equal(b.top[0].at, 111);
  assert.equal(b.pcTop[0].at, 111);
  assert.equal(b.eventTop[0].at, 222);
});

test("écran géant hors soirée : le 1er porte l'heure de son record, pour la garde « Nouveau n°1 »", async (t) => {
  const env = setup(t, false);
  add(env, "lou", 500, 111);
  assert.equal((await showing(env)).top[0].at, 111);
});

test("record monté en mémoire : la ligne garde son heure", async (t) => {
  const env = setup(t);
  add(env, "lou");
  await sign(env, "lou", LOU);
  run(env, "partie", "lou");
  add(env, "max", 100, 1);
  enter(env, "max", 100, 1);
  await read(env);
  await finish(env, "partie", LOU, 500);
  const b = await read(env);
  assert.equal(b.top[0].at, NOW);
  assert.equal(b.eventTop[0].at, NOW);
});

test("record pas encore dans la liste en mémoire : place, rival et nombre de joueurs sont justes, le cache n'est pas touché", async (t) => {
  const env = setup(t);
  add(env, "max", 400, 10, 400);
  enter(env, "max", 400, 10);
  add(env, "lou");
  await sign(env, "lou", LOU);
  await read(env);
  env.DB.db.prepare("UPDATE profiles SET best = 300, best_at = 20, pc_best = 500, pc_best_at = 20 WHERE id = 'lou'").run();
  enter(env, "lou", 300, 20);
  const { me, count, pcCount, eventCount } = await read(env, LOU);
  assert.deepEqual([me.rank, me.pcRank, me.eventRank], [2, 1, 2]);
  assert.deepEqual([count, pcCount, eventCount], [2, 2, 2]);
  assert.equal(me.rival.pseudo, "max");
  assert.equal(me.pcRival, null);
  assert.equal(me.eventRival.best, 400);
  const other = await read(env);
  assert.deepEqual(ids(other.top), ["max"]);
  assert.deepEqual(ids(other.eventTop), ["max"]);
});

for (const [at, place] of [[10, 1], [30, 2]]) {
  test(`record frais à égalité : le premier à avoir fait le temps passe devant (fait à ${at}, ${place}e)`, async (t) => {
    const env = setup(t);
    add(env, "max", 500, 20);
    enter(env, "max", 500, 20);
    add(env, "lou");
    await sign(env, "lou", LOU);
    await read(env);
    env.DB.db.prepare("UPDATE profiles SET best = 500, best_at = ? WHERE id = 'lou'").run(at);
    enter(env, "lou", 500, at);
    const { me } = await read(env, LOU);
    assert.deepEqual([me.rank, me.eventRank], [place, place]);
    assert.equal(me.rival?.pseudo, place === 1 ? undefined : "max");
  });
}

test("joueur retiré ou sans record : jamais inséré dans sa copie du classement", async (t) => {
  const env = setup(t);
  add(env, "lou", 500, 10);
  add(env, "max");
  await sign(env, "lou", LOU);
  await sign(env, "max", MAX);
  env.DB.db.prepare("UPDATE profiles SET banned = 1 WHERE id = 'lou'").run();
  const banned = await read(env, LOU);
  assert.equal(banned.me.rank, null);
  assert.equal(banned.count, 0);
  const empty = await read(env, MAX);
  assert.equal(empty.me.rank, null);
  assert.equal(empty.count, 0);
});

test("classement plein : un record frais après le 1 000e garde sa place comptée en base", async (t) => {
  const env = setup(t);
  for (let i = 1; i <= 1001; i++) add(env, "j" + i, 1000 + i, 5);
  add(env, "lou");
  await sign(env, "lou", LOU);
  await read(env);
  env.DB.db.prepare("UPDATE profiles SET best = 5, best_at = 20 WHERE id = 'lou'").run();
  const { me, top } = await read(env, LOU);
  assert.equal(me.rank, 1002);
  assert.ok(!top.some((r) => r.me));
});

function holdRead(env, marker) {
  let open;
  const gate = new Promise((ok) => (open = ok));
  const real = env.DB.prepare;
  env.DB.prepare = (sql) => {
    const statement = real(sql);
    if (!sql.includes(marker)) return statement;
    env.DB.prepare = real;
    return {
      bind: (...args) => {
        const bound = statement.bind(...args);
        return {
          all: async () => {
            const out = await bound.all();
            await gate;
            return out;
          },
        };
      },
    };
  };
  return open;
}

const shortly = () => new Promise((ok) => setTimeout(ok, 5));

test("lecture de la soirée en vol pendant un record : la réponse garde le record et sa place", async (t) => {
  const env = setup(t);
  add(env, "max", 100, 1);
  enter(env, "max", 200, 1);
  add(env, "lou");
  await sign(env, "lou", LOU);
  run(env, "partie", "lou");
  const release = holdRead(env, "e.player_id AS id");
  void eventRanking(env, 1);
  const done = finish(env, "partie", LOU, 500);
  await shortly();
  release();
  const body = await (await done).json();
  assert.equal(body.eventImproved, true);
  assert.equal(body.eventRank, 1);
  assert.equal(body.eventCount, 2);
});

test("lecture du général en vol pendant un record : la réponse garde le record et sa place", async (t) => {
  const env = setup(t);
  add(env, "max", 200, 1);
  add(env, "lou");
  await sign(env, "lou", LOU);
  run(env, "partie", "lou");
  const release = holdRead(env, "FROM profiles WHERE banned = 0 AND best > 0");
  void generalRanking(env);
  const done = finish(env, "partie", LOU, 100);
  await shortly();
  release();
  const body = await (await done).json();
  assert.equal(body.improved, true);
  assert.equal(body.rank, 2);
  assert.equal(body.rival.pseudo, "max");
});

test("renvoi d'un score : l'ordre des égalités en mémoire ne change pas", async (t) => {
  const env = setup(t);
  for (const [id, token] of [["lou", LOU], ["max", MAX]]) {
    add(env, id);
    await sign(env, id, token);
    run(env, "partie-" + id, id);
  }
  await read(env);
  await finish(env, "partie-lou", LOU, 500);
  env.clock.now += 1000;
  await finish(env, "partie-max", MAX, 500);
  await finish(env, "partie-lou", LOU, 500);
  const b = await read(env);
  assert.deepEqual(ids(b.top), ["lou", "max"]);
  assert.deepEqual(ids(b.eventTop), ["lou", "max"]);
});

const outOfParty = (env, id, removed = true, event = 1) => removeFromEvent({
  req: new Request("http://local/api/admin/players/" + id + "/soiree", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ event, removed }) }),
  env,
  params: [id],
});

const twoPlayers = (env) => {
  add(env, "lou", 900, NOW - 5000);
  enter(env, "lou", 800, NOW - 5000);
  add(env, "max", 700, NOW - 4000);
  enter(env, "max", 600, NOW - 4000);
};

test("retiré de la soirée : absent du classement, de l'écran et du fil de la soirée, présent au général", async (t) => {
  const env = setup(t);
  twoPlayers(env);
  assert.equal((await outOfParty(env, "lou")).status, 200);
  assert.deepEqual(ids(await eventRanking(env, 1, 0)), ["max"]);
  assert.deepEqual(ids(await generalRanking(env)), ["lou", "max"]);
  const shown = await showing(env);
  assert.deepEqual(shown.top.map((r) => r.pseudo), ["max"]);
  assert.equal(shown.count, 1);
  assert.deepEqual(shown.feed.filter((i) => i.kind === "best").map((i) => i.pseudo), ["max"]);
});

test("retiré de la soirée : son nouveau pseudo n'est plus accueilli sur l'écran géant pendant la soirée", async (t) => {
  const env = setup(t);
  for (const id of ["neo", "zed"]) env.DB.db.prepare("INSERT INTO profiles (id, pseudo, pseudo_key, token, created_at) VALUES (?, ?, ?, ?, ?)").run(id, id, id, "jeton-" + id, NOW - 1000);
  assert.equal((await outOfParty(env, "neo")).status, 200);
  assert.deepEqual((await showing(env)).feed.filter((i) => i.kind === "join").map((i) => i.pseudo), ["zed"]);
});

test("retiré de la soirée : ses parties ne comptent pas pour elle, il se voit hors classement, réintégré il revient avec son ancien record", async (t) => {
  const env = setup(t);
  twoPlayers(env);
  await sign(env, "lou", LOU);
  await outOfParty(env, "lou");
  run(env, "partie", "lou");
  const body = await (await finish(env, "partie", LOU, 5000)).json();
  assert.equal(body.eventRank, null);
  assert.deepEqual(ids(await eventRanking(env, 1, 0)), ["max"]);
  assert.equal((await read(env, LOU)).me.eventRank, null);
  assert.equal((await outOfParty(env, "lou", false)).status, 200);
  const back = await eventRanking(env, 1, 0);
  assert.deepEqual(back.map((r) => [r.id, r.best]), [["lou", 800], ["max", 600]]);
});

test("retiré de la soirée avant d'y jouer : il n'y entre pas en jouant", async (t) => {
  const env = setup(t);
  add(env, "lou", 900, NOW - 5000);
  await sign(env, "lou", LOU);
  assert.equal((await outOfParty(env, "lou")).status, 200);
  run(env, "partie", "lou");
  await finish(env, "partie", LOU, 5000);
  assert.deepEqual(await eventRanking(env, 1, 0), []);
});

test("retiré de la soirée : joueur ou soirée inconnus refusés, rien n'est écrit", async (t) => {
  const env = setup(t);
  twoPlayers(env);
  assert.equal((await outOfParty(env, "personne")).status, 404);
  assert.equal((await outOfParty(env, "lou", true, 9)).status, 404);
  assert.equal((await outOfParty(env, "lou", true, "1")).status, 400);
  assert.equal(env.DB.db.prepare("SELECT COUNT(*) AS n FROM entries WHERE removed = 1").get().n, 0);
});

test("admin, onglet soirée : le retiré est marqué, passe sous les nouveaux venus, ne compte ni pour l'écart suspect ni comme actif", async (t) => {
  const env = setup(t);
  for (const [id, best] of [["lou", 9000], ["max", 7000], ["zoe", 1000]]) {
    add(env, id);
    enter(env, id, best, NOW - 5000);
  }
  env.DB.db.prepare("INSERT INTO profiles (id, pseudo, pseudo_key, token, created_at) VALUES ('neo', 'neo', 'neo', 'jeton-neo', ?)").run(NOW);
  env.DB.db.prepare("UPDATE profiles SET last_at = ? WHERE id = 'lou'").run(NOW);
  await outOfParty(env, "lou");
  const data = await (await players({ req: new Request("http://local/api/admin/players"), env })).json();
  assert.equal(data.event.id, 1);
  assert.deepEqual(data.players.map((p) => [p.pseudo, p.removed, p.active, p.suspect]), [["max", 0, false, "high"], ["zoe", 0, false, null], ["neo", 0, false, null], ["lou", 1, false, null]]);
});

test("retiré de la soirée puis comptes réunis : le compte gardé reste retiré", async (t) => {
  const env = setup(t);
  twoPlayers(env);
  await outOfParty(env, "lou");
  await mergeInto(env, "max", "lou");
  assert.deepEqual(await eventRanking(env, 1, 0), []);
});

test("retiré de la soirée : sa fiche ne la compte pas dans sa meilleure soirée", async (t) => {
  const env = setup(t);
  twoPlayers(env);
  await outOfParty(env, "lou");
  const fiche = await (await card({ req: new Request("http://local/api/players/lou"), env, params: ["lou"] })).json();
  assert.equal(fiche.eventBest, null);
  assert.equal(fiche.events, 1);
});

test("admin, onglet soirée : un retiré n'est pas le 2e qui fait passer le 1er pour suspect", async (t) => {
  const env = setup(t);
  for (const [id, best] of [["max", 7000], ["lou", 1000]]) {
    add(env, id);
    enter(env, id, best, NOW - 5000);
  }
  await outOfParty(env, "lou");
  const data = await (await players({ req: new Request("http://local/api/admin/players"), env })).json();
  assert.deepEqual(data.players.map((p) => [p.pseudo, p.suspect]), [["max", null], ["lou", null]]);
});

test("succès débloqués envoyés sur chaque classement, gardés quand un record frais remplace la ligne", async (t) => {
  const env = setup(t);
  for (const [id, best] of [["lou", 4000], ["max", 3000]]) {
    add(env, id, best, NOW - 1000, best);
    enter(env, id, best, NOW - 1000);
  }
  env.DB.db.prepare("UPDATE profiles SET look = ? WHERE id = 'lou'").run(JSON.stringify({ ach: 35 }));
  await sign(env, "lou", LOU);
  run(env, "partie", "lou");
  const marks = async (token) => {
    const b = await read(env, token);
    return [b.top, b.pcTop, b.eventTop].map((list) => list.map((r) => r.ach));
  };
  const all = [[35, 0], [35, 0], [35, 0]];
  assert.deepEqual(await marks(), all);
  assert.deepEqual(await marks(LOU), all);
  await finish(env, "partie", LOU, 5000);
  assert.deepEqual(await marks(), all);
});

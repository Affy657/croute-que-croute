import { json, fail, readJson, bearer, outdated, updateRequired, tooFast, allowed } from "../http";
import { sha256 } from "../security";
import { findProfile, eventRanking, withRow, LATE_MS, type EventRow, type Ranked } from "../db";
import { cleanSub, deliver, pushReady, type PushMessage, type PushSub } from "../push";
import type { Ctx } from "../router";

export const BATCH = 20;
export const PODIUM = 3;
export const QUIET_MS = 2 * 60 * 1000;
export const OPEN_WINDOW_MS = 30 * 60 * 1000;
export const RESULTS_AFTER_MS = LATE_MS + 15000;
const RESULTS_WINDOW_MS = 3600 * 1000;
const EVENT_COLS = "id, name, opens_at, closes_at";
const SUB_ROWS = `FROM push_subs ps JOIN sessions s ON s.token_hash = ps.token_hash JOIN profiles p ON p.id = s.player_id WHERE p.banned = 0`;
const SUB_COLS = "ps.token_hash, ps.endpoint, ps.p256dh, ps.auth, s.player_id";

interface SubRow extends PushSub {
  token_hash: string;
  player_id: string;
}

export const place = (n: number) => (n === 1 ? "1er" : n + "e");

export async function subscribe({ req, env }: Ctx) {
  if (!pushReady(env)) return fail(404, "Introuvable.");
  if (outdated(req, env)) return updateRequired();
  const me = await findProfile(req, env);
  if (!me) return fail(401, "Joueur inconnu.");
  if (!(await allowed(env.RENAME_LIMIT, "push:" + me.id))) return tooFast();
  const sub = cleanSub(await readJson(req));
  if (!sub) return fail(400, "Abonnement invalide.");
  const now = Date.now(), mine = await sha256(bearer(req));
  await env.DB.batch([
    env.DB.prepare("DELETE FROM push_subs WHERE endpoint = ?1 AND token_hash <> ?2").bind(sub.endpoint, mine),
    env.DB.prepare(
      `INSERT INTO push_subs (token_hash, endpoint, p256dh, auth, created_at, told_event)
       VALUES (?1, ?2, ?3, ?4, ?5, (SELECT COALESCE(MAX(id), 0) FROM events WHERE opens_at <= ?5 AND closes_at > ?5))
       ON CONFLICT (token_hash) DO UPDATE SET endpoint = excluded.endpoint, p256dh = excluded.p256dh, auth = excluded.auth,
         told_event = CASE WHEN excluded.told_event > 0 THEN excluded.told_event ELSE push_subs.told_event END`,
    ).bind(mine, sub.endpoint, sub.p256dh, sub.auth, now),
  ]);
  return json({ ok: true }, 201);
}

export async function unsubscribe({ req, env }: Ctx) {
  if (outdated(req, env)) return updateRequired();
  const token = bearer(req);
  if (!token) return fail(401, "Joueur inconnu.");
  await env.DB.prepare("DELETE FROM push_subs WHERE token_hash = ?").bind(await sha256(token)).run();
  return json({ ok: true });
}

async function send(env: Env, rows: SubRow[], message: (row: SubRow) => PushMessage, now: number) {
  if (!rows.length) return;
  const sent = await Promise.all(rows.map((r) => deliver(env, r, message(r), now)));
  const ok = rows.filter((_, i) => sent[i] === "ok").map((r) => r.token_hash), gone = rows.filter((_, i) => sent[i] === "gone").map((r) => r.token_hash);
  const list = (n: number, from = 2) => Array.from({ length: n }, (_, i) => "?" + (i + from)).join(", ");
  const statements = [];
  if (ok.length) statements.push(env.DB.prepare(`UPDATE push_subs SET pushed_at = ?1 WHERE token_hash IN (${list(ok.length)})`).bind(now, ...ok));
  if (gone.length) statements.push(env.DB.prepare(`DELETE FROM push_subs WHERE token_hash IN (${list(gone.length, 1)})`).bind(...gone));
  if (statements.length) await env.DB.batch(statements);
}

export function overtaken(before: Ranked[], row: Ranked) {
  const after = withRow(before, row);
  const out: { id: string; from: number; to: number }[] = [];
  before.slice(0, PODIUM).forEach((r, i) => {
    if (r.id === row.id) return;
    const to = after.findIndex((a) => a.id === r.id) + 1 || after.length + 1;
    if (to > i + 1) out.push({ id: r.id, from: i + 1, to });
  });
  return out;
}

export async function tellOvertaken(env: Env, event: EventRow, before: Ranked[], row: Ranked, now = Date.now()) {
  const passed = overtaken(before, row);
  if (!passed.length) return;
  const { results } = await env.DB.prepare(
    `SELECT ${SUB_COLS} ${SUB_ROWS} AND s.player_id IN (${passed.map((_, i) => "?" + (i + 2)).join(", ")}) AND (ps.pushed_at IS NULL OR ps.pushed_at <= ?1) LIMIT ${BATCH}`,
  )
    .bind(now - QUIET_MS, ...passed.map((p) => p.id))
    .all<SubRow>();
  await send(env, results, (r) => {
    const { to } = passed.find((p) => p.id === r.player_id)!;
    const body = to <= PODIUM ? `${row.pseudo} te passe devant : tu es ${place(to)}. Rejoue pour reprendre ta place !` : `${row.pseudo} te sort du podium. Rejoue pour y revenir !`;
    return { title: event.name, body, tag: "podium", ttl: 600 };
  }, now);
}

async function results(env: Env, now: number) {
  const event = await env.DB.prepare(`SELECT ${EVENT_COLS} FROM events WHERE results_told = 0 AND closes_at <= ?1 AND closes_at > ?2 ORDER BY closes_at LIMIT 1`)
    .bind(now - RESULTS_AFTER_MS, now - RESULTS_WINDOW_MS)
    .first<EventRow>();
  if (!event) return 0;
  if (!(await env.DB.prepare("UPDATE events SET results_told = 1 WHERE id = ? AND results_told = 0").bind(event.id).run()).meta.changes) return 0;
  const top = (await eventRanking(env, event.id, 0)).slice(0, PODIUM);
  if (!top.length) return 0;
  const { results: rows } = await env.DB.prepare(`SELECT ${SUB_COLS} ${SUB_ROWS} AND s.player_id IN (${top.map((_, i) => "?" + (i + 1)).join(", ")}) LIMIT ${BATCH}`)
    .bind(...top.map((r) => r.id))
    .all<SubRow>();
  await send(env, rows, (r) => {
    const rank = top.findIndex((t) => t.id === r.player_id) + 1;
    const body = rank === 1 ? "Tu gagnes l'événement ! Passe au bar chercher ton lot." : `Tu finis ${place(rank)} de l'événement : passe au bar chercher ton lot !`;
    return { title: event.name, body, tag: "resultat", ttl: 6 * 3600 };
  }, now);
  return rows.length;
}

async function opening(env: Env, now: number, budget: number) {
  const event = await env.DB.prepare(`SELECT ${EVENT_COLS} FROM events WHERE opens_at <= ?1 AND closes_at > ?1 AND opens_at > ?2 ORDER BY opens_at DESC LIMIT 1`)
    .bind(now, now - OPEN_WINDOW_MS)
    .first<EventRow>();
  if (!event) return;
  const { results: rows } = await env.DB.prepare(`SELECT ${SUB_COLS} ${SUB_ROWS} AND ps.told_event <> ?1 LIMIT ?2`).bind(event.id, budget).all<SubRow>();
  if (!rows.length) return;
  await env.DB.prepare(`UPDATE push_subs SET told_event = ?1 WHERE token_hash IN (${rows.map((_, i) => "?" + (i + 2)).join(", ")})`)
    .bind(event.id, ...rows.map((r) => r.token_hash))
    .run();
  const ttl = Math.max(60, Math.round((event.opens_at + OPEN_WINDOW_MS - now) / 1000));
  await send(env, rows, () => ({ title: event.name, body: "C'est parti ! Les meilleurs temps de l'événement gagnent des consos au bar.", tag: "soiree", ttl }), now);
}

export async function tick(env: Env, now = Date.now()) {
  if (!pushReady(env)) return;
  const used = await results(env, now);
  if (used < BATCH) await opening(env, now, BATCH - used);
  if (new Date(now).getUTCMinutes() === 0) await env.DB.prepare("DELETE FROM push_subs WHERE token_hash NOT IN (SELECT token_hash FROM sessions)").run();
}

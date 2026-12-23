import { json, fail, readJson, bearer, clientIp, tooFast, allowed } from "../http";
import { randomToken, sha256, safeEqual } from "../security";
import { cleanName, cleanRole, cleanPseudo, pseudoKey, pseudoProblem } from "../validate";
import { pendingEvent, lastEvent, eventById, forgetCaches, type EventRow } from "../db";
import type { Ctx } from "../router";
import { tell } from "../live";
import { mergeInto } from "./link";

const INVITE_MS = 48 * 3600 * 1000;
const SEEN_MS = 5 * 60 * 1000;
const SESSION_MS = 30 * 24 * 3600 * 1000;
const JOINED_MS = 15 * 60 * 1000;
const ACTIVE_MS = 10 * 60 * 1000;
const SUSPECT_MS = 15000, SUSPECT_RATIO = 1.15, SUSPECT_MIN = 6000, SUSPECT_LEAD = 1.3;

export interface AdminAuth {
  id: string | null;
  name: string;
  role: string;
}

interface AdminRow {
  id: string;
  name: string;
  role: string;
  last_seen: number;
  revoked: number;
}

interface PlayerAdminRow {
  id: string;
  pseudo: string;
  best: number;
  banned: number;
  removed?: number;
  run_count: number;
  best_elapsed: number | null;
  checked: number;
  last_at: number | null;
}

const keyMatches = async (env: Env, key: unknown) =>
  !!env.ADMIN_KEY && typeof key === "string" && key.length > 0 && (await safeEqual(key, env.ADMIN_KEY));

const throttled = async (req: Request, env: Env) => !(await allowed(env.ADMIN_LIMIT, "admin:" + clientIp(req)));

async function createSession(env: Env, name: string, role: string) {
  const token = randomToken();
  const now = Date.now();
  await env.DB.prepare("INSERT INTO admins (id, name, role, token_hash, created_at, last_seen) VALUES (?, ?, ?, ?, ?, ?)")
    .bind(crypto.randomUUID(), name, role, await sha256(token), now, now)
    .run();
  return json({ token, admin: { name, role } }, 201);
}

export async function adminAuth(req: Request, env: Env): Promise<AdminAuth | "slow" | null> {
  const key = req.headers.get("x-admin-key");
  if (key) {
    if (await keyMatches(env, key)) return { id: null, name: "Clé admin", role: "owner" };
    return (await throttled(req, env)) ? "slow" : null;
  }
  const token = bearer(req);
  if (!token) return null;
  const row = await env.DB.prepare("SELECT id, name, role, last_seen, revoked FROM admins WHERE token_hash = ?")
    .bind(await sha256(token))
    .first<AdminRow>();
  const now = Date.now();
  if (!row || row.revoked || now - row.last_seen > SESSION_MS) return null;
  if (now - row.last_seen > SEEN_MS) {
    await env.DB.prepare("UPDATE admins SET last_seen = ? WHERE id = ?").bind(now, row.id).run();
  }
  return { id: row.id, name: row.name, role: row.role };
}

export async function login({ req, env }: Ctx) {
  const body = await readJson(req);
  if (!(await keyMatches(env, body.key))) return (await throttled(req, env)) ? tooFast() : fail(401, "Clé admin incorrecte.");
  const name = cleanName(body.name);
  if (!name) return fail(400, "Prénom de 1 à 30 caractères.");
  return createSession(env, name, "owner");
}

export async function accept({ req, env }: Ctx) {
  const invite = (await readJson(req)).invite;
  if (typeof invite !== "string" || !invite) return fail(400, "Invitation invalide.");
  const hash = await sha256(invite);
  const row = await env.DB.prepare("SELECT name, role, expires_at, used_at FROM admin_invites WHERE token_hash = ?")
    .bind(hash)
    .first<{ name: string; role: string; expires_at: number; used_at: number | null }>();
  if (!row) return (await throttled(req, env)) ? tooFast() : fail(404, "Invitation inconnue.");
  if (row.used_at) return fail(410, "Invitation déjà utilisée.");
  if (Date.now() > row.expires_at) return fail(410, "Invitation expirée, demande un nouveau lien.");
  const res = await env.DB.prepare("UPDATE admin_invites SET used_at = ? WHERE token_hash = ? AND used_at IS NULL")
    .bind(Date.now(), hash)
    .run();
  if (!res.meta.changes) return fail(410, "Invitation déjà utilisée.");
  return createSession(env, row.name, row.role);
}

export const me = async ({ auth }: Ctx) => json({ admin: { name: auth!.name, role: auth!.role } });

export async function logout({ env, auth }: Ctx) {
  if (auth!.id) await env.DB.prepare("UPDATE admins SET revoked = 1 WHERE id = ?").bind(auth!.id).run();
  return json({ ok: true });
}

function farAhead(rows: PlayerAdminRow[]) {
  const [first, second] = rows.filter((p) => !p.banned && !p.removed && p.best > 0);
  return first && second && first.best >= SUSPECT_MIN && first.best > second.best * SUSPECT_LEAD ? first.id : null;
}

function suspect(p: PlayerAdminRow, ahead: string | null) {
  if (!p.best || p.checked === p.best) return null;
  if (p.id === ahead) return "high";
  if (p.best_elapsed !== null && p.best_elapsed > p.best * 10 * SUSPECT_RATIO + SUSPECT_MS) return "slow";
  return null;
}

const statusOf = (e: EventRow, now: number) => (now < e.opens_at ? "upcoming" : now < e.closes_at ? "open" : "closed");

const eventJson = (e: EventRow, now: number) => ({ id: e.id, name: e.name, opensAt: e.opens_at, closesAt: e.closes_at, status: statusOf(e, now) });

const time = (raw: unknown) => (typeof raw === "number" && Number.isFinite(raw) ? Math.round(raw) : null);

interface Stats {
  players: number;
  runs: number;
}

const PC_RUNS = "SELECT COUNT(*) FROM runs WHERE device = 'pc' AND finished_at IS NOT NULL AND player_id IN (SELECT id FROM profiles WHERE pc_best > 0)";
const STATS = {
  general: `SELECT (SELECT COUNT(*) FROM profiles WHERE best > 0) AS players, (SELECT COALESCE(SUM(run_count), 0) FROM profiles) - (${PC_RUNS}) AS runs`,
  pc: `SELECT (SELECT COUNT(*) FROM profiles WHERE pc_best > 0) AS players, (${PC_RUNS}) AS runs`,
  event: "SELECT COUNT(*) AS players, COALESCE(SUM(run_count), 0) AS runs FROM entries WHERE event_id = ? AND run_count > 0",
};

export async function players({ req, env }: Ctx) {
  const now = Date.now();
  const asked = new URL(req.url).searchParams.get("scope");
  const board = asked === "general" || asked === "pc" ? asked : null;
  const event = (await pendingEvent(env, now)) ?? (await lastEvent(env));
  const [best, at, elapsed, checked] = board === "pc" ? ["pc_best", "pc_best_at", "pc_best_elapsed", "pc_checked"] : ["best", "best_at", "best_elapsed", "checked"];
  const cols = `id, pseudo, ${best} AS best, banned, run_count, ${elapsed} AS best_elapsed, ${checked} AS checked, last_at FROM profiles`;
  const joined = env.DB.prepare(
    `SELECT ${cols} INDEXED BY profiles_joined WHERE created_at > ? AND banned = 0 ORDER BY created_at DESC LIMIT 50`,
  ).bind(now - JOINED_MS);
  let rows: PlayerAdminRow[] = [], fresh: PlayerAdminRow[] = [], stats: Stats = { players: 0, runs: 0 };
  if (board) {
    const [ranked, out, recent, counted] = await env.DB.batch<PlayerAdminRow>([
      env.DB.prepare(`SELECT ${cols} WHERE banned = 0 AND ${best} > 0 ORDER BY ${best} DESC, ${at} ASC`),
      env.DB.prepare(`SELECT ${cols} WHERE banned = 1 ORDER BY ${best} DESC, ${at} ASC`),
      joined,
      env.DB.prepare(STATS[board]),
    ]);
    rows = [...ranked.results, ...out.results];
    fresh = recent.results;
    stats = counted.results[0] as unknown as Stats;
  } else if (event) {
    const [entries, recent, counted] = await env.DB.batch<PlayerAdminRow>([
      env.DB.prepare(
        `SELECT p.id, p.pseudo, e.best, p.banned, e.removed, e.run_count, e.best_elapsed, e.checked, p.last_at FROM entries e JOIN profiles p ON p.id = e.player_id
         WHERE e.event_id = ?
         ORDER BY p.banned ASC, e.removed ASC, e.best DESC, e.best_at ASC`,
      ).bind(event.id),
      joined,
      env.DB.prepare(STATS.event).bind(event.id),
    ]);
    rows = entries.results;
    fresh = recent.results.map((p) => ({ ...p, best: 0 }));
    stats = counted.results[0] as unknown as Stats;
  }
  const listed = new Set(rows.map((p) => p.id));
  fresh = fresh.filter((p) => !listed.has(p.id));
  const firstOut = rows.findIndex((p) => p.banned || p.removed);
  const shown = firstOut < 0 ? [...rows, ...fresh] : [...rows.slice(0, firstOut), ...fresh, ...rows.slice(firstOut)];
  const ahead = farAhead(rows);
  return json({
    now,
    scope: board ?? "event",
    event: event ? eventJson(event, now) : null,
    players: shown.map((p) => ({
      id: p.id,
      pseudo: p.pseudo,
      best: p.best,
      banned: p.banned,
      removed: p.removed ?? 0,
      runs: p.run_count,
      suspect: suspect(p, ahead),
      active: !p.banned && !p.removed && (p.last_at ?? 0) > now - ACTIVE_MS,
    })),
    stats,
  });
}

const NAME_ERROR = "Nom d'event de 1 à 60 caractères.";

function eventName(value: unknown) {
  const name = typeof value === "string" ? value.trim() : "";
  return name && name.length <= 60 ? name : null;
}

export async function createEvent({ req, env, exec }: Ctx) {
  const now = Date.now();
  const body = await readJson(req);
  const name = eventName(body.name);
  const opensAt = time(body.opensAt) ?? now;
  const closesAt = time(body.closesAt);
  if (!name) return fail(400, NAME_ERROR);
  if (closesAt === null || closesAt <= now) return fail(400, "L'heure de fin doit être dans le futur.");
  if (closesAt <= opensAt) return fail(400, "La fin doit être après le début.");
  const created = await env.DB.prepare(
    `INSERT INTO events (name, opens_at, closes_at, created_at)
     SELECT ?1, ?2, ?3, ?4 WHERE NOT EXISTS (SELECT 1 FROM events WHERE closes_at > ?4)`,
  )
    .bind(name, opensAt, closesAt, now)
    .run();
  if (!created.meta.changes) {
    const current = await pendingEvent(env, now);
    return fail(
      409,
      current && current.opens_at > now
        ? "Un event est déjà prévu. Modifie-le, ou supprime-le dans « Modifier »."
        : "Un event est déjà en cours. Modifie-le, ou ferme-le en avançant sa fin à maintenant.",
    );
  }
  forgetCaches();
  tell(env, exec);
  return json({ ok: true }, 201);
}

export async function deleteEvent({ env, params, exec }: Ctx) {
  if (!/^\d{1,15}$/.test(params[0])) return fail(404, "Event inconnu.");
  const id = Number(params[0]), now = Date.now();
  const res = await env.DB.prepare(
    `DELETE FROM events WHERE id = ?1 AND opens_at > ?2
     AND NOT EXISTS (SELECT 1 FROM entries WHERE event_id = ?1) AND NOT EXISTS (SELECT 1 FROM runs WHERE event_id = ?1)`,
  )
    .bind(id, now)
    .run();
  if (res.meta.changes) {
    forgetCaches();
    tell(env, exec);
    return json({ ok: true });
  }
  const event = await eventById(env, id);
  if (!event) return fail(404, "Event inconnu.");
  if (event.closes_at <= now) return fail(409, "Cet event est fini, il ne se supprime plus.");
  if (event.opens_at <= now) return fail(409, "Cet event a déjà commencé : ferme-le en avançant sa fin à maintenant.");
  return fail(409, "Cet event a déjà des parties ou des joueurs, il ne se supprime plus.");
}

export async function updateEvent({ req, env, exec }: Ctx) {
  const event = await pendingEvent(env);
  if (!event) return fail(404, "Aucun event en cours ou prévu.");
  const body = await readJson(req);
  const name = body.name === undefined ? event.name : eventName(body.name);
  if (!name) return fail(400, NAME_ERROR);
  const opensAt = time(body.opensAt) ?? event.opens_at;
  const closesAt = time(body.closesAt) ?? event.closes_at;
  if (closesAt <= opensAt) return fail(400, "La fin doit être après le début.");
  await env.DB.prepare("UPDATE events SET name = ?, opens_at = ?, closes_at = ? WHERE id = ?")
    .bind(name, opensAt, Math.max(closesAt, Date.now()), event.id)
    .run();
  forgetCaches();
  tell(env, exec);
  return json({ ok: true });
}

export async function removeFromEvent({ req, env, params, exec }: Ctx) {
  const body = await readJson(req);
  const eventId = body.event;
  if (!Number.isInteger(eventId)) return fail(400, "Event manquant.");
  if (typeof body.removed !== "boolean") return fail(400, "Retirer ou réintégrer : choix manquant.");
  const res = await env.DB.prepare(
    `INSERT INTO entries (event_id, player_id, removed) SELECT ?1, ?2, ?3
     WHERE EXISTS (SELECT 1 FROM events WHERE id = ?1) AND EXISTS (SELECT 1 FROM profiles WHERE id = ?2)
     ON CONFLICT (event_id, player_id) DO UPDATE SET removed = excluded.removed`,
  ).bind(eventId, params[0], body.removed ? 1 : 0).run();
  if (!res.meta.changes) return fail(404, "Joueur ou event inconnu.");
  forgetCaches();
  tell(env, exec);
  return json({ ok: true });
}

export async function ban({ req, env, params, exec }: Ctx) {
  const banned = (await readJson(req)).banned;
  if (typeof banned !== "boolean") return fail(400, "Retirer ou réintégrer : choix manquant.");
  const res = await env.DB.prepare("UPDATE profiles SET banned = ? WHERE id = ?").bind(banned ? 1 : 0, params[0]).run();
  if (!res.meta.changes) return fail(404, "Joueur inconnu.");
  forgetCaches();
  tell(env, exec);
  return json({ ok: true });
}

export async function checkRecord({ req, env, params }: Ctx) {
  const { scope, event, best } = await readJson(req);
  if (typeof best !== "number" || !Number.isInteger(best) || best <= 0) return fail(400, "Record manquant.");
  if (scope !== "event" && scope !== "general" && scope !== "pc") return fail(400, "Classement inconnu.");
  if (scope === "event" && !Number.isInteger(event)) return fail(400, "Event manquant.");
  const id = params[0];
  const profile = env.DB.prepare("UPDATE profiles SET checked = best WHERE id = ? AND best = ?").bind(id, best);
  const statements = {
    pc: [env.DB.prepare("UPDATE profiles SET pc_checked = pc_best WHERE id = ? AND pc_best = ?").bind(id, best)],
    general: [profile, env.DB.prepare("UPDATE entries SET checked = best WHERE player_id = ? AND best = ?").bind(id, best)],
    event: [env.DB.prepare("UPDATE entries SET checked = best WHERE player_id = ? AND best = ? AND event_id = ?").bind(id, best, scope === "event" ? event : 0), profile],
  }[scope];
  const [shown] = await env.DB.batch(statements);
  if (!shown.meta.changes) return fail(409, "Le record a changé entre-temps : regarde le nouveau avant de valider.");
  return json({ ok: true });
}

export async function renamePlayer({ req, env, params, exec }: Ctx) {
  const raw = (await readJson(req)).pseudo;
  const problem = pseudoProblem(raw);
  if (problem) return fail(400, problem);
  const pseudo = cleanPseudo(raw)!;
  try {
    const res = await env.DB.prepare("UPDATE profiles SET pseudo = ?, pseudo_key = ? WHERE id = ?").bind(pseudo, pseudoKey(pseudo), params[0]).run();
    if (!res.meta.changes) return fail(404, "Joueur inconnu.");
  } catch (e) {
    if (String(e).includes("UNIQUE")) return fail(409, "Ce pseudo est déjà pris.");
    throw e;
  }
  forgetCaches();
  tell(env, exec);
  return json({ pseudo });
}

interface MergeRow {
  id: string;
  pseudo: string;
  best: number;
  pc_best: number;
  run_count: number;
  banned: number;
}

const account = (p: MergeRow) => ({ pseudo: p.pseudo, best: p.best, pcBest: p.pc_best, runs: p.run_count });

export async function merge({ req, env, exec }: Ctx) {
  const body = await readJson(req);
  const keys = [body.keep, body.from].map((raw) => (typeof raw === "string" ? pseudoKey(raw) : ""));
  if (keys.some((k) => k.length < 2)) return fail(400, "Tape les deux pseudos.");
  const find = (key: string) =>
    env.DB.prepare("SELECT id, pseudo, best, pc_best, run_count, banned FROM profiles WHERE pseudo_key = ?").bind(key).first<MergeRow>();
  const [keep, from] = await Promise.all(keys.map(find));
  if (!keep || !from) return fail(404, "Pseudo inconnu : " + String(keep ? body.from : body.keep).trim() + ".");
  if (keep.id === from.id) return fail(400, "C'est deux fois le même compte.");
  if (keep.banned || from.banned) return fail(403, "Réintègre d'abord le joueur retiré du classement.");
  if (body.confirm !== true) return json({ keep: account(keep), from: account(from) });
  await mergeInto(env, keep.id, from.id);
  tell(env, exec);
  return json({ pseudo: keep.pseudo, merged: from.pseudo });
}

export async function invite({ req, env, auth }: Ctx) {
  const body = await readJson(req);
  const name = cleanName(body.name);
  const role = cleanRole(body.role);
  if (!name) return fail(400, "Prénom de 1 à 30 caractères.");
  if (!role) return fail(400, "Rôle inconnu.");
  const token = randomToken();
  const now = Date.now();
  await env.DB.prepare(
    "INSERT INTO admin_invites (token_hash, name, role, created_by, created_at, expires_at) VALUES (?, ?, ?, ?, ?, ?)",
  )
    .bind(await sha256(token), name, role, auth!.id, now, now + INVITE_MS)
    .run();
  return json({ url: `${new URL(req.url).origin}/admin#invite=${token}`, expiresAt: now + INVITE_MS }, 201);
}

export async function team({ env, auth }: Ctx) {
  const { results } = await env.DB.prepare(
    "SELECT id, name, role, created_at, last_seen FROM admins WHERE revoked = 0 ORDER BY role DESC, created_at ASC",
  ).all<{ id: string; name: string; role: string; created_at: number; last_seen: number }>();
  return json({ team: results.map((a) => ({ ...a, me: a.id === auth!.id })) });
}

export async function revoke({ env, params }: Ctx) {
  const res = await env.DB.prepare(
    `UPDATE admins SET revoked = 1
     WHERE id = ?1 AND revoked = 0
       AND (role <> 'owner' OR (SELECT COUNT(*) FROM admins WHERE role = 'owner' AND revoked = 0) > 1)`,
  )
    .bind(params[0])
    .run();
  if (res.meta.changes) {
    await env.DB.prepare("UPDATE admin_invites SET expires_at = 0 WHERE created_by = ? AND used_at IS NULL").bind(params[0]).run();
    return json({ ok: true });
  }
  const target = await env.DB.prepare("SELECT 1 FROM admins WHERE id = ? AND revoked = 0").bind(params[0]).first();
  return target ? fail(409, "Impossible de retirer le dernier propriétaire.") : fail(404, "Admin inconnu.");
}

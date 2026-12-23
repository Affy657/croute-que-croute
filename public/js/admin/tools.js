export const LIMIT = 20;

/** @param {string} text */
export const fold = (text) => String(text || "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();

/** @type {Record<AdminFilter, (p: AdminPlayer) => boolean>} */
export const FILTERS = {
  suspect: (p) => !!p.suspect && !p.banned && !p.removed,
  active: (p) => p.active,
  out: (p) => !!(p.banned || p.removed)
};

/**
 * @param {AdminPlayer[]} players
 * @param {string} query
 * @param {boolean} all
 * @param {AdminFilter | null} [only]
 */
export function visiblePlayers(players, query, all, only = null) {
  let rank = 0;
  const ranked = players.map((player) => ({ player, rank: !player.banned && !player.removed && player.best > 0 ? ++rank : 0 }));
  const wanted = fold(query);
  const found = ranked.filter((r) => (!wanted || fold(r.player.pseudo).includes(wanted)) && (!only || FILTERS[only](r.player)));
  const rows = wanted || only || all ? found : found.slice(0, LIMIT);
  return { rows, rest: found.length - rows.length };
}

/** @param {number} server @param {number} sent @param {number} got */
export const skewOf = (server, sent, got) => server - (sent + got) / 2;

/** @param {{ opensAt: number, closesAt: number }} ev @param {number} now */
export const phase = (ev, now) => (now < ev.opensAt ? "upcoming" : now < ev.closesAt ? "open" : "closed");

/** @param {string} name */
export function nextName(name) {
  const m = /^(.*#\s*)(\d+)\s*$/.exec(name || "");
  return m ? m[1] + (Number(m[2]) + 1) : "";
}

/** @param {number} start @param {{ opensAt: number, closesAt: number } | null} last */
export const endAfter = (start, last) => (Number.isFinite(start) && last && last.closesAt > last.opensAt ? start + last.closesAt - last.opensAt : NaN);

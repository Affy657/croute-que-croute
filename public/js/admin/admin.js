import { fmtCs, clock, ord } from "../shared/format.js";
import { VERSION } from "../version.js";
import { call, serverNow, session, setToken, since, syncClock } from "./api.js";
import { $, ask, button, cell, closeModal, closeModals, day, hour, openModal, say, toast } from "./dom.js";
import { clearErrors, loadErrorCount, loadErrors } from "./errors.js";
import { FILTERS, visiblePlayers, phase, nextName, endAfter } from "./tools.js";

const REFRESH_MS = 30000, RETRY_MS = 10000, ERRORS_MS = 60000;

document.documentElement.dataset.version = VERSION;

/** @type {AdminRole | null} */
let me = null;
/** @type {AdminData | null} */
let data = null;
/** @type {Timer} */
let timer = null;
/** @type {Timer} */
let retry = null;
let scope = "event";
let view = "event";
let showAll = false;
/** @type {AdminFilter | null} */
let filter = null;
/** @type {string | null} */
let openId = null;
let endTouched = false;
let loads = 0;
let loadedAt = 0;
let shownStart = "";
let shownEnd = "";
const hash = location.hash.slice(1);
let invited = new URLSearchParams(hash).get("invite");
const STATUS = { open: "Event en cours", upcoming: "Prochain event", closed: "Dernier event" };
const FORMS = [["editEndBtn", "endForm"], ["newEventBtn", "eventForm"]];
/** @type {Record<string, string>} */
const VIEWS = { event: "viewEvent", errors: "viewErrors", team: "viewTeam" };
const SUSPECT_LABELS = { high: "À vérifier : loin devant le 2e.", slow: "À vérifier : partie ralentie, mise en pause ou envoyée en retard." };
/** @type {Record<AdminFilter, [string, string]>} */
const FILTER_LABELS = { suspect: ["à vérifier", "à vérifier"], active: ["actif", "actifs"], out: ["retiré", "retirés"] };

/** @param {number} ms */
const toInput = (ms) => new Date(ms - new Date(ms).getTimezoneOffset() * 60000).toISOString().slice(0, 16);
/** @param {string} value */
const fromInput = (value) => (value ? new Date(value).getTime() : NaN);
/** @param {unknown} e */
const reason = (e) => /** @type {Error} */ (e).message;
/** @param {number} n */
const runsLabel = (n) => n + (n > 1 ? " parties" : " partie");
const isOwner = () => !!me && me.role === "owner";

/** @param {string} message */
function unread(message) {
  say($("playersMsg"), message + (loadedAt ? " Données de " + hour(loadedAt) + "." : ""));
  if (!data) $("eventName").textContent = "Event pas chargé";
}

/** @param {string} screen */
function show(screen) {
  $("login").hidden = screen !== "login";
  $("invite").hidden = screen !== "invite";
  $("app").hidden = screen !== "app";
  $("views").hidden = screen !== "app" || !isOwner();
}

/** @param {string} next */
function openView(next) {
  view = isOwner() && Object.keys(VIEWS).includes(next) ? next : "event";
  for (const [name, id] of Object.entries(VIEWS)) $(id).hidden = name !== view;
  for (const b of document.querySelectorAll("[data-view]")) {
    if (b.dataset.view === view) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  history.replaceState(null, "", view === "event" ? "/admin" : "/admin#" + view);
  if (view === "errors") void loadErrors();
  if (view === "team") void loadTeam();
}

function signOut() {
  setToken(null);
  me = null;
  data = null;
  loadedAt = 0;
  closeModals();
  openForm(null);
  clearErrors();
  $("players").replaceChildren();
  $("team").replaceChildren();
  clearInterval(/** @type {number} */ (timer));
  clearTimeout(/** @type {number} */ (retry));
  $("inviteResult").hidden = true;
  $("inviteUrl").value = "";
  if (invited) showInvite(invited);
  else show("login");
}
session.onSignOut = signOut;

/** @param {string} id @param {() => Promise<void>} fn */
function onSubmit(id, fn) {
  const form = $(id);
  let busy = false;
  form.addEventListener("submit", /** @param {Event} e */ async (e) => {
    e.preventDefault();
    if (busy) return;
    busy = true;
    const buttons = form.querySelectorAll("button");
    for (const b of buttons) b.disabled = true;
    try {
      await fn();
    } finally {
      busy = false;
      for (const b of buttons) b.disabled = false;
    }
  });
}

function renderEvent() {
  const ev = data && data.event;
  $("eventName").textContent = ev ? ev.name : "Aucun event";
  const best = data ? Math.max(0, ...data.players.filter((p) => !p.banned && !p.removed).map((p) => p.best)) : 0;
  $("statPlayers").textContent = data ? data.stats.players : 0;
  $("statRuns").textContent = data ? data.stats.runs : 0;
  $("statBest").textContent = best ? fmtCs(best) : "-";
  tick();
}

/** @param {AdminEvent} ev @param {string | null} state */
function eventDates(ev, state) {
  if (state === "upcoming") return "Début " + day(ev.opensAt) + ", fin à " + hour(ev.closesAt) + ".";
  if (state === "open") return "Commencé à " + hour(ev.opensAt) + ", fin à " + hour(ev.closesAt) + ".";
  return "Classement fermé depuis " + day(ev.closesAt) + ".";
}

function tick() {
  if (!data) return;
  const ev = data.event, now = serverNow(), state = ev ? phase(ev, now) : null;
  $("eventStatus").textContent = state ? STATUS[state] : "Event";
  $("eventStatus").classList.toggle("now", state === "open");
  const pending = state === "open" || state === "upcoming";
  $("editEndBtn").hidden = !pending;
  $("newEventBtn").hidden = pending;
  $("closeNowBtn").hidden = state !== "open";
  $("deleteEventBtn").hidden = state !== "upcoming";
  $("eventCount").hidden = !pending;
  if (!ev) {
    $("eventEnd").textContent = "Crée un event pour ouvrir son classement. En dehors, le classement général tourne tout le temps.";
    return;
  }
  $("eventClock").textContent = clock((state === "upcoming" ? ev.opensAt : ev.closesAt) - now);
  $("eventClockLabel").textContent = state === "upcoming" ? "avant le début" : "avant la fin";
  $("eventEnd").textContent = eventDates(ev, state);
}

/** @param {AdminPlayer} p */
function outLabel(p) {
  if (p.banned) return "retiré partout";
  return p.removed ? "retiré de l'event" : "";
}

/** @param {AdminPlayer} p */
function rowClass(p) {
  if (FILTERS.out(p)) return "out";
  return p.suspect ? "suspect" : "";
}

/** @param {AdminPlayer} p */
function sheetState(p) {
  if (p.banned) return "Retiré de tous les classements.";
  if (p.removed) return "Retiré de l'event.";
  return p.suspect ? SUSPECT_LABELS[p.suspect] : "";
}

/** @param {{ player: AdminPlayer, rank: number }} row */
function playerRow({ player: p, rank }) {
  const li = cell("li", rowClass(p), "");
  const row = cell("button", "player", "");
  row.type = "button";
  row.dataset.id = p.id;
  const name = cell("span", "name", p.pseudo);
  if (p.active) {
    const dot = cell("span", "live", "");
    dot.setAttribute("role", "img");
    dot.setAttribute("aria-label", "Actif");
    dot.title = "Une partie finie ces 10 dernières minutes";
    name.prepend(dot);
  }
  const state = outLabel(p) || (p.suspect ? "à vérifier" : "");
  row.append(
    cell("span", "pos", rank ? String(rank) : ""),
    name,
    cell("span", "meta", runsLabel(p.runs) + (state ? ", " + state : "")),
    cell("span", "time", p.best ? fmtCs(p.best) : "-")
  );
  row.addEventListener("click", () => openSheet(p.id));
  li.append(row);
  return li;
}

/** @param {AdminPlayer[]} players */
function renderFilters(players) {
  let chips = 0;
  for (const chip of $("filters").children) {
    const kind = /** @type {AdminFilter} */ (chip.dataset.filter), n = players.filter(FILTERS[kind]).length;
    if (!n && filter === kind) filter = null;
    chip.hidden = !n;
    chip.textContent = n + " " + FILTER_LABELS[kind][n > 1 ? 1 : 0];
    if (n) chips++;
  }
  for (const chip of $("filters").children) chip.setAttribute("aria-pressed", String(chip.dataset.filter === filter));
  $("filters").hidden = !chips;
}

/** @param {AdminPlayer[]} players @param {string} query */
function emptyText(players, query) {
  if (!players.length) return "Aucun joueur pour l'instant.";
  return query ? "Aucun pseudo ne contient « " + query + " »." : "Aucun joueur ici.";
}

function renderPlayers() {
  const players = data ? data.players : [];
  renderFilters(players);
  const query = $("playerSearch").value;
  const { rows, rest } = visiblePlayers(players, query, showAll, filter);
  const focused = document.activeElement instanceof HTMLElement ? document.activeElement.dataset.id : undefined;
  $("players").replaceChildren(...rows.map(playerRow));
  if (focused) {
    const again = [...$("players").querySelectorAll(".player")].find((b) => b.dataset.id === focused);
    if (again) again.focus({ preventScroll: true });
  }
  $("moreBtn").hidden = !rest;
  $("moreBtn").textContent = rest > 1 ? "Voir les " + rest + " autres" : "Voir l'autre joueur";
  $("playersEmpty").textContent = emptyText(players, query.trim());
  $("playersEmpty").hidden = rows.length > 0;
}

/** @param {string | null} id */
const playerOf = (id) => (data && data.players.find((p) => p.id === id)) || null;

/** @param {string} id */
function openSheet(id) {
  const p = playerOf(id);
  if (!p) return;
  openId = id;
  $("renameInput").value = p.pseudo;
  $("mergeFrom").value = "";
  say($("sheetMsg"), "");
  renderSheet();
  openModal($("sheet"));
}

/** @param {AdminPlayer} p @param {AdminEvent | null} event */
function sheetActions(p, event) {
  const actions = [];
  if (event && !p.banned) actions.push(p.removed
    ? moveButton("Réintégrer à l'event", "ghost", p, "/soiree", { event: event.id, removed: false }, "Ce pseudo revient au classement de l'event, avec son record d'avant.", p.pseudo + " est de retour dans l'event.")
    : moveButton("Retirer de l'event", "ghost", p, "/soiree", { event: event.id, removed: true }, "Ce pseudo quitte le classement de l'event, et reste au classement général.", p.pseudo + " est retiré de l'event."));
  actions.push(p.banned
    ? moveButton("Réintégrer partout", "ghost", p, "/ban", { banned: false }, "Ce pseudo revient dans tous les classements.", p.pseudo + " est de retour partout.")
    : moveButton("Retirer partout", "danger", p, "/ban", { banned: true }, "Ce pseudo quitte tous les classements, events compris.", p.pseudo + " est retiré partout."));
  return actions;
}

function renderSheet() {
  const p = playerOf(openId);
  if (!p || !data) {
    closeModal($("sheet"));
    return;
  }
  const { rank } = visiblePlayers(data.players, "", true).rows.find((r) => r.player === p) || { rank: 0 };
  $("sheetName").textContent = p.pseudo;
  $("sheetFacts").textContent = [rank ? ord(rank) : "", p.best ? fmtCs(p.best) + " s" : "Pas de record", runsLabel(p.runs), p.active ? "actif" : ""].filter(Boolean).join(" · ");
  say($("sheetState"), sheetState(p));
  $("checkBtn").hidden = !FILTERS.suspect(p);
  $("mergeForm").hidden = !isOwner() || !!p.banned;
  $("sheetActions").replaceChildren(...sheetActions(p, data.scope === "event" ? data.event : null));
}

/**
 * @param {string} label
 * @param {string} cls
 * @param {AdminPlayer} p
 * @param {string} path
 * @param {object} body
 * @param {string} text
 * @param {string} done
 */
function moveButton(label, cls, p, path, body, text, done) {
  const btn = button(label, cls, async () => {
    if (!(await ask({ title: label.split(" ")[0] + " " + p.pseudo + " ?", text, yes: label, danger: cls === "danger" }))) return;
    btn.disabled = true;
    try {
      await call("POST", "/api/admin/players/" + p.id + path, body);
      closeModal($("sheet"));
      await load();
      toast(done);
    } catch (e) {
      say($("sheetMsg"), reason(e));
      btn.disabled = false;
    }
  });
  return btn;
}

$("checkBtn").addEventListener("click", async () => {
  const p = playerOf(openId);
  if (!p || !data) return;
  $("checkBtn").disabled = true;
  try {
    await call("POST", "/api/admin/players/" + p.id + "/verifie", { scope: data.scope, event: data.event ? data.event.id : null, best: p.best });
    closeModal($("sheet"));
    await load();
    toast("Record de " + p.pseudo + " vérifié.");
  } catch (e) {
    await load();
    say($("sheetMsg"), reason(e));
  } finally {
    $("checkBtn").disabled = false;
  }
});

onSubmit("renameForm", async () => {
  const p = playerOf(openId), pseudo = $("renameInput").value;
  if (!p || pseudo.trim() === p.pseudo) return;
  try {
    const r = await call("POST", "/api/admin/players/" + p.id + "/pseudo", { pseudo });
    closeModal($("sheet"));
    await load();
    toast(p.pseudo + " s'appelle maintenant " + r.pseudo + ".");
  } catch (e) {
    say($("sheetMsg"), reason(e));
  }
});

/** @param {MergeSide} a */
const summary = (a) => a.pseudo + " (" + (a.best ? fmtCs(a.best) + " s, " : "") + runsLabel(a.runs) + ")";

onSubmit("mergeForm", async () => {
  const p = playerOf(openId);
  if (!p) return;
  const pair = { keep: p.pseudo, from: $("mergeFrom").value };
  say($("sheetMsg"), "");
  try {
    const { keep, from } = await call("POST", "/api/admin/merge", pair);
    const text = summary(keep) + " garde le meilleur record, toutes les parties, les succès et les appareils des deux. " + summary(from) + " disparaît, c'est définitif.";
    if (!(await ask({ title: "Réunir les deux comptes ?", text, yes: "Réunir", danger: true }))) return;
    const r = await call("POST", "/api/admin/merge", { ...pair, confirm: true });
    closeModal($("sheet"));
    await load();
    toast(r.merged + " est réuni dans " + r.pseudo + ".");
  } catch (e) {
    say($("sheetMsg"), reason(e));
  }
});

async function load() {
  const asked = scope, mine = ++loads, sent = Date.now();
  try {
    const next = await call("GET", "/api/admin/players" + (asked === "event" ? "" : "?scope=" + asked));
    syncClock(next.now, sent);
    if (asked !== scope || mine !== loads || !session.token) return;
    data = next;
    loadedAt = Date.now();
    for (const b of document.querySelectorAll(".scope")) b.setAttribute("aria-selected", String(b.dataset.scope === next.scope));
    say($("playersMsg"), "");
    renderEvent();
    renderPlayers();
    if ($("sheet").hasAttribute("open")) renderSheet();
  } catch (e) {
    if (asked === scope && mine === loads) unread(reason(e));
  }
}

/** @param {TeamMate} a */
function mateRow(a) {
  const li = cell("li", "mate", ""), main = cell("div", "main", "");
  const seen = serverNow() - a.last_seen < 5 * 60000 ? "actif à l'instant" : "vu " + since(a.last_seen);
  main.append(cell("span", "name", a.name + (a.me ? " (toi)" : "")), cell("span", "meta", (a.role === "owner" ? "Propriétaire" : "Admin") + ", " + seen));
  li.append(main);
  if (a.me) return li;
  const btn = button("Retirer", "ghost small", async () => {
    if (!(await ask({ title: "Retirer " + a.name + " ?", text: "Son accès admin est coupé et son appareil déconnecté.", yes: "Retirer", danger: true }))) return;
    btn.disabled = true;
    try {
      await call("POST", "/api/admin/team/" + a.id + "/revoke");
      await loadTeam();
      toast(a.name + " n'a plus accès.");
    } catch (e) {
      say($("teamMsg"), reason(e));
      btn.disabled = false;
    }
  });
  li.append(btn);
  return li;
}

async function loadTeam() {
  try {
    const { team } = await call("GET", "/api/admin/team");
    $("team").replaceChildren(...team.map(mateRow));
    say($("teamMsg"), "");
  } catch (e) {
    say($("teamMsg"), reason(e));
  }
}

async function boot() {
  try {
    me = /** @type {AdminRole} */ ((await call("GET", "/api/admin/me")).admin);
  } catch (e) {
    if (!session.token) return;
    show("app");
    unread(reason(e));
    clearTimeout(/** @type {number} */ (retry));
    retry = setTimeout(boot, RETRY_MS);
    return;
  }
  invited = null;
  $("who").textContent = me.name + ", " + (me.role === "owner" ? "propriétaire" : "admin");
  show("app");
  openView(location.hash.slice(1));
  await load();
  if (isOwner() && view !== "errors") await loadErrorCount();
  clearInterval(/** @type {number} */ (timer));
  timer = setInterval(() => {
    if (!document.hidden) load();
  }, REFRESH_MS);
}

onSubmit("loginForm", async () => {
  try {
    const r = await call("POST", "/api/admin/login", { name: $("loginName").value, key: $("loginKey").value });
    setToken(r.token);
    $("loginKey").value = "";
    say($("loginMsg"), "");
    await boot();
  } catch (e) {
    say($("loginMsg"), reason(e));
  }
});

/** @param {string} invite */
async function acceptInvite(invite) {
  const r = await call("POST", "/api/admin/accept", { invite });
  invited = null;
  setToken(r.token);
  history.replaceState(null, "", "/admin");
  await boot();
}

/** @param {string} invite */
function showInvite(invite) {
  show("invite");
  $("acceptBtn").onclick = async () => {
    $("acceptBtn").disabled = true;
    try {
      await acceptInvite(invite);
    } catch (e) {
      say($("inviteMsg"), reason(e));
    } finally {
      $("acceptBtn").disabled = false;
    }
  };
}

onSubmit("pasteForm", async () => {
  const text = $("pasteInvite").value.trim();
  const match = text.match(/invite=([a-f0-9]+)/i) || text.match(/^([a-f0-9]{32,})$/i);
  if (!match) {
    say($("pasteMsg"), "Ce n'est pas un lien d'invitation.");
    return;
  }
  try {
    await acceptInvite(match[1]);
    $("pasteInvite").value = "";
    say($("pasteMsg"), "");
  } catch (e) {
    say($("pasteMsg"), reason(e));
  }
});

/** @param {string | null} id */
function openForm(id) {
  say($("eventMsg"), "");
  for (const [btn, form] of FORMS) {
    $(form).hidden = form !== id;
    $(btn).setAttribute("aria-expanded", String(form === id));
  }
}

function fillEnd() {
  const end = endAfter(fromInput($("eventStartInput").value), data && data.event);
  if (Number.isFinite(end)) $("eventEndInput").value = toInput(end);
}

$("editEndBtn").addEventListener("click", () => {
  const opening = $("endForm").hidden;
  openForm(opening ? "endForm" : null);
  if (opening && data && data.event) {
    $("editName").value = data.event.name;
    $("startAt").value = shownStart = toInput(data.event.opensAt);
    $("endAt").value = shownEnd = toInput(data.event.closesAt);
  }
});

/** @param {string} id @param {(ev: AdminEvent) => { title: string, text: string, yes: string }} question @param {(ev: AdminEvent) => Promise<unknown>} send @param {string} done */
function onEventButton(id, question, send, done) {
  $(id).addEventListener("click", async () => {
    const ev = data && data.event;
    if (!ev || !(await ask({ ...question(ev), danger: true }))) return;
    $(id).disabled = true;
    try {
      await send(ev);
      openForm(null);
      await load();
      toast(done);
    } catch (e) {
      say($("eventMsg"), reason(e));
    } finally {
      $(id).disabled = false;
    }
  });
}

onEventButton(
  "closeNowBtn",
  (ev) => ({ title: "Terminer « " + ev.name + " » ?", text: "Le classement se ferme tout de suite et ne pourra plus être rouvert.", yes: "Terminer" }),
  () => call("PATCH", "/api/admin/events/current", { closesAt: Math.floor(serverNow()) }),
  "Event terminé."
);
onEventButton(
  "deleteEventBtn",
  (ev) => ({ title: "Supprimer « " + ev.name + " » ?", text: "Il n'a pas encore commencé : il disparaît, et l'écran géant ne l'annonce plus.", yes: "Supprimer" }),
  (ev) => call("DELETE", "/api/admin/events/" + ev.id),
  "Event supprimé."
);

$("newEventBtn").addEventListener("click", () => {
  const opening = $("eventForm").hidden;
  openForm(opening ? "eventForm" : null);
  if (!opening) return;
  if (!$("eventNameInput").value && data && data.event) $("eventNameInput").value = nextName(data.event.name);
  if (!$("eventStartInput").value) $("eventStartInput").value = toInput(serverNow());
  if (!$("eventEndInput").value) fillEnd();
});

$("eventStartInput").addEventListener("input", () => {
  if (!endTouched) fillEnd();
});
$("eventEndInput").addEventListener("input", () => {
  endTouched = true;
});

for (const b of document.querySelectorAll("[data-close]")) b.addEventListener("click", () => openForm(null));
for (const b of document.querySelectorAll("[data-view]")) b.addEventListener("click", () => openView(b.dataset.view));

for (const b of document.querySelectorAll(".scope")) {
  b.addEventListener("click", () => {
    scope = b.dataset.scope;
    showAll = false;
    filter = null;
    load();
  });
}

for (const chip of $("filters").children) {
  chip.addEventListener("click", () => {
    filter = filter === chip.dataset.filter ? null : chip.dataset.filter;
    renderPlayers();
  });
}

$("playerSearch").addEventListener("input", renderPlayers);
$("moreBtn").addEventListener("click", () => {
  showAll = true;
  renderPlayers();
});

onSubmit("endForm", async () => {
  const now = serverNow(), ev = data && data.event;
  /** @type {{ name: string, opensAt?: number, closesAt?: number }} */
  const change = { name: $("editName").value };
  if ($("startAt").value !== shownStart) change.opensAt = fromInput($("startAt").value);
  if ($("endAt").value !== shownEnd) change.closesAt = fromInput($("endAt").value);
  const { opensAt, closesAt } = { opensAt: NaN, closesAt: NaN, ...ev, ...change };
  if (closesAt <= now && !(await ask({ title: "Terminer l'event ?", text: "Cette fin est déjà passée : le classement se ferme tout de suite et ne pourra plus être rouvert.", yes: "Terminer", danger: true }))) return;
  if (ev && ev.opensAt <= now && now < ev.closesAt && opensAt > now && !(await ask({ title: "Repousser le début ?", text: "Ce début est dans le futur : l'event quitte l'écran géant et ne compte plus de parties jusqu'à cette heure.", yes: "Repousser", danger: true }))) return;
  try {
    await call("PATCH", "/api/admin/events/current", change);
    openForm(null);
    await load();
    toast("Event modifié.");
  } catch (e) {
    say($("eventMsg"), reason(e));
  }
});

onSubmit("eventForm", async () => {
  try {
    await call("POST", "/api/admin/events", {
      name: $("eventNameInput").value,
      opensAt: fromInput($("eventStartInput").value),
      closesAt: fromInput($("eventEndInput").value)
    });
    openForm(null);
    $("eventNameInput").value = "";
    $("eventStartInput").value = "";
    $("eventEndInput").value = "";
    endTouched = false;
    await load();
    toast("Event créé.");
  } catch (e) {
    say($("eventMsg"), reason(e));
  }
});

onSubmit("inviteForm", async () => {
  try {
    const r = await call("POST", "/api/admin/invites", { name: $("inviteName").value, role: $("inviteRole").value });
    $("inviteUrl").value = r.url;
    $("inviteResult").hidden = false;
    $("shareBtn").hidden = !navigator.share;
    $("inviteName").value = "";
    say($("inviteFormMsg"), "");
  } catch (e) {
    say($("inviteFormMsg"), reason(e));
  }
});

$("copyBtn").addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText($("inviteUrl").value);
    toast("Lien copié.");
  } catch (e) {
    $("inviteUrl").select();
    toast("Sélectionne le lien et copie-le.");
  }
});

$("shareBtn").addEventListener("click", () => {
  navigator.share({ title: "Croûte Admin", text: "Ton accès admin à Croûte que Croûte", url: $("inviteUrl").value }).catch(() => {});
});

$("logoutBtn").addEventListener("click", async () => {
  if (!(await ask({ title: "Se déconnecter ?", text: "Il faudra un nouveau lien d'invitation, ou la clé admin, pour revenir sur cet appareil.", yes: "Se déconnecter" }))) return;
  try { await call("POST", "/api/admin/logout"); } catch (e) {}
  signOut();
});

document.addEventListener("visibilitychange", () => {
  if (document.hidden || !me) return;
  void load();
  if (isOwner()) void loadErrorCount();
});

setInterval(() => {
  if (me) tick();
}, 1000);

setInterval(() => {
  if (isOwner() && !document.hidden) void loadErrorCount();
}, ERRORS_MS);

if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js?v=" + encodeURIComponent(VERSION)).catch(() => {});

if (session.token) void boot();
else if (invited) showInvite(invited);
else show("login");

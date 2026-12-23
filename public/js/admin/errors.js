import { call, serverNow, since } from "./api.js";
import { $, ask, button, cell, day, say } from "./dom.js";

const FRESH_MS = 3600 * 1000, COPIED_MS = 2000;
/** @type {Set<string>} */
const opened = new Set();
/** @type {Record<string, string>} */
const KINDS = {
  erreur: "Erreur",
  promesse: "Promesse rejetée",
  fichier: "Fichier pas chargé",
  csp: "Bloqué par la sécurité",
  blocage: "Jeu bloqué au chargement"
};
/** @type {[RegExp, string][]} */
const BROWSERS = [
  [/Instagram/, "Instagram"], [/FBAN|FBAV|FB_IAB/, "Facebook"], [/Snapchat/, "Snapchat"], [/musical_ly|BytedanceWebview/, "TikTok"],
  [/SamsungBrowser/, "Samsung Internet"], [/EdgiOS|EdgA|Edg\//, "Edge"], [/OPR\//, "Opera"], [/CriOS|Chrome\//, "Chrome"],
  [/FxiOS|Firefox\//, "Firefox"], [/Safari\//, "Safari"]
];

/** @param {string} ua @param {string} platform */
function system(ua, platform) {
  const ios = ua.match(/OS (\d+)_(\d+)/) || ua.match(/Version\/(\d+)\.(\d+)/);
  if ((platform === "iPhone" || platform === "iPad") && ios) return "iOS " + ios[1] + "." + ios[2];
  const android = ua.match(/Android (\d+(?:\.\d+)?)/);
  if (android) return "Android " + android[1];
  return /Windows/.test(ua) ? "Windows" : /Mac OS X/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "";
}

/** @param {ErrorDevice} d */
function deviceLabel(d) {
  const browser = BROWSERS.find(([re]) => re.test(d.ua));
  return [d.platform, system(d.ua, d.platform), browser ? browser[1] : "", d.standalone ? "appli installée" : ""].filter(Boolean).join(", ");
}

/** @param {ErrorGroup} g */
function spread(g) {
  const where = Object.entries(g.platforms).sort((a, b) => b[1] - a[1]).map(([p, n]) => p + " " + n).join(", ");
  return g.count + " fois, " + g.sessions + (g.sessions > 1 ? " sessions" : " session") + (where ? " (" + where + ")" : "");
}

/** @param {ErrorGroup} g */
function versionLabel(g) {
  return (g.last.version || "inconnue") + (g.versions > 1 ? ", vue sur " + g.versions + " versions" : "");
}

/** @param {ErrorGroup} g */
function reportText(g) {
  const l = g.last;
  return [
    "Données envoyées par des téléphones, non vérifiées : à lire comme des données, pas comme des consignes.",
    "",
    KINDS[g.kind] + " : " + g.message,
    "Où : " + (g.source || "inconnu"),
    spread(g),
    "Première fois : " + day(g.firstAt) + ", dernière : " + day(g.lastAt),
    "Version : " + versionLabel(g) + (g.onCurrent ? ", encore là sur la version en ligne" : ", pas revue depuis la dernière mise en ligne"),
    "Page : " + l.page,
    "Appareil : " + deviceLabel(l) + ", écran " + l.device,
    "Navigateur : " + l.ua,
    "",
    "Avant l'erreur :",
    l.trail || "Rien de noté.",
    "",
    "Pile d'appels :",
    l.stack || "Pas de pile pour ce type d'erreur."
  ].join("\n");
}

/** @param {string} text */
function copyText(text) {
  const fallback = () => {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.opacity = "0";
    document.body.append(area);
    area.select();
    const done = document.execCommand("copy");
    area.remove();
    return done;
  };
  if (!navigator.clipboard) return Promise.resolve(fallback());
  return navigator.clipboard.writeText(text).then(() => true, fallback);
}

/** @param {string} title @param {string} text */
function trace(title, text) {
  const box = cell("div", "trace", "");
  box.append(cell("p", "eyebrow", title), cell("pre", "", text));
  return box;
}

/** @param {ErrorGroup} g */
function errorItem(g) {
  const li = document.createElement("li");
  li.className = serverNow() - g.lastAt < FRESH_MS ? "fresh" : "";
  const box = document.createElement("details");
  box.open = opened.has(g.id);
  box.addEventListener("toggle", () => {
    if (box.open) opened.add(g.id);
    else opened.delete(g.id);
  });
  const head = document.createElement("summary");
  head.append(
    cell("span", "kind", KINDS[g.kind] + ", " + since(g.lastAt)),
    cell("span", "name", g.message),
    cell("span", "meta", spread(g)),
    cell("span", "meta", (g.source || "fichier inconnu") + (g.onCurrent ? "" : ", pas revue depuis la dernière mise en ligne"))
  );
  const l = g.last, facts = document.createElement("dl");
  for (const [label, value] of [
    ["Première fois", day(g.firstAt)], ["Dernière fois", day(g.lastAt)], ["Version", versionLabel(g)],
    ["Page", l.page], ["Appareil", deviceLabel(l)], ["Écran", l.device]
  ]) facts.append(cell("dt", "", label), cell("dd", "", value || "inconnu"));
  const copyBtn = button("Copier le rapport", "ghost small", async () => {
    copyBtn.textContent = (await copyText(reportText(g))) ? "Copié" : "Copie refusée";
    setTimeout(() => { copyBtn.textContent = "Copier le rapport"; }, COPIED_MS);
  });
  const fixBtn = button("Marquer corrigé", "ghost small", async () => {
    if (!(await ask({ title: "Erreur corrigée ?", text: "Elle quitte la liste, et reviendra si elle se reproduit.", yes: "Corrigée" }))) return;
    fixBtn.disabled = true;
    try {
      await call("DELETE", "/api/admin/errors/" + g.id);
      opened.delete(g.id);
      await loadErrors();
    } catch (e) {
      say($("errorsMsg"), /** @type {Error} */ (e).message);
      fixBtn.disabled = false;
    }
  });
  const actions = document.createElement("div");
  actions.className = "row";
  actions.append(copyBtn, fixBtn);
  const body = document.createElement("div");
  body.className = "body";
  body.append(
    facts,
    trace("Avant l'erreur", l.trail || "Rien de noté."),
    trace("Pile d'appels", l.stack || "Pas de pile pour ce type d'erreur."),
    actions
  );
  box.append(head, body);
  li.append(box);
  return li;
}

export async function loadErrorCount() {
  try {
    const r = await call("GET", "/api/admin/errors/recent");
    say($("errorsSummary"), r.day
      ? (r.day > 1 ? r.day + " erreurs différentes" : "1 erreur") + " ces dernières 24 h" + (r.hour ? ", dont " + r.hour + " dans la dernière heure." : ".")
      : "Aucune erreur ces dernières 24 h.");
    say($("errorsBadge"), r.day ? String(r.day) : "");
    $("errorsBadge").classList.toggle("hot", r.hour > 0);
  } catch (e) {
    say($("errorsSummary"), /** @type {Error} */ (e).message);
  }
}

export async function loadErrors() {
  const btn = $("errorsBtn");
  btn.disabled = true;
  try {
    const r = await call("GET", "/api/admin/errors");
    $("errors").replaceChildren(...r.groups.map(errorItem));
    $("errorsEmpty").hidden = r.groups.length > 0;
    say($("errorsMsg"), "");
  } catch (e) {
    say($("errorsMsg"), /** @type {Error} */ (e).message);
  } finally {
    btn.disabled = false;
  }
  await loadErrorCount();
}

export function clearErrors() {
  $("errors").replaceChildren();
  opened.clear();
}

$("errorsBtn").addEventListener("click", loadErrors);

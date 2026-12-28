export const URGENT = "--pendant-soiree";
export const NO_GITHUB = "--sans-github";
export const CHECKS = [["tests.yml", "Tests"], ["safari.yml", "Safari"], ["equite.yml", "Équité"]];
export const OFF_GIT = ["public/music/theme.m4a", ...["death", "first", "near", "record", "start"].map((name) => `public/sfx/${name}.mp3`)];

const parts = (v) => v.split(".").map(Number);

export function newer(a, b) {
  const [x, y] = [parts(a), parts(b)];
  const i = x.findIndex((n, k) => n !== y[k]);
  return i >= 0 && x[i] > y[i];
}

export const LIVE_BRANCH = "production";
export const onCloudflare = (env = process.env) => env.WORKERS_CI === "1";

export function cloudProblem({ status, branch }) {
  if (status.trim()) return "des changements ne sont pas enregistrés dans git.";
  return branch === LIVE_BRANCH ? null : `Cloudflare ne met en ligne que la branche ${LIVE_BRANCH}.`;
}

export function gitProblem({ status, branch, ahead }) {
  if (status.trim()) return "des changements ne sont pas enregistrés dans git.";
  if (branch.trim() !== "master") return "on ne part que de master.";
  if (ahead.trim() !== "0") return "master n'est pas envoyé sur GitHub : git push origin master.";
  return null;
}

const SOON_MS = 2 * 3600 * 1000;

export function blocked(board, args = [], command = "npm run deploy") {
  if (args.includes(URGENT)) return null;
  const urgent = `En cas d'urgence seulement : ${command} -- ${URGENT}`;
  const { event: ev, next, now } = board;
  if (ev && now < ev.finalAt) {
    const why = ev.status === "open" ? "est ouverte" : "compte encore ses dernières parties (15 s après la fin)";
    return `la soirée « ${ev.name} » ${why}. ${urgent}`;
  }
  if (next && next.opensAt - now < SOON_MS) return `la soirée « ${next.name} » ouvre dans ${Math.ceil((next.opensAt - now) / 60000)} min. ${urgent}`;
  return null;
}

const listed = (workflow, key) => {
  const line = workflow.match(new RegExp(`\\b${key}:\\s*\\[([^\\]]*)\\]`));
  return line ? [...line[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]) : [];
};

export const ignoredPaths = (workflow) => listed(workflow, "paths-ignore");
export const watchedPaths = (workflow) => listed(workflow, "paths");

export const ignored = (file, patterns) => patterns.some((p) => (p.endsWith("/**") ? file.startsWith(p.slice(0, -2)) : file === p));

export const stillValid = (changed, watched, skip) => (watched.length ? !changed.some((f) => ignored(f, watched)) : changed.every((f) => ignored(f, skip)));

export function checkFailed(name, file, runs, fits) {
  const last = runs.find((r) => fits(r.headSha));
  const again = `gh workflow run ${file} --ref master`;
  if (!last) return `${name} n'a pas tourné sur ce commit. Lancer : ${again}, puis relancer la mise en ligne quand il est vert.`;
  if (last.status !== "completed") return `${name} tourne encore sur ce commit : relancer la mise en ligne quand il est fini.`;
  if (last.conclusion !== "success") return `${name} n'est pas vert sur ce commit (${last.conclusion}). Corriger, ou relancer : ${again}.`;
  return null;
}

export function drift(lock, installed) {
  const root = lock.packages[""];
  return Object.keys({ ...root.dependencies, ...root.devDependencies })
    .map((name) => [name, lock.packages["node_modules/" + name]?.version, installed(name)])
    .filter(([, want, have]) => want !== have)
    .map(([name, want, have]) => `${name} ${have || "absent"} au lieu de ${want}`);
}

export function offGitProblem(listing) {
  const found = listing.split(/\r?\n/).filter(Boolean);
  const missing = OFF_GIT.filter((f) => !found.includes(f));
  const extra = found.filter((f) => !OFF_GIT.includes(f));
  const why = [];
  if (missing.length) why.push(`fichiers hors git absents, le jeu partirait sans son : ${missing.join(", ")}`);
  if (extra.length) why.push(`fichiers ignorés par git qui seraient servis en ligne : ${extra.join(", ")}`);
  return why.length ? why.join(". ") + "." : null;
}

export function summary({ number, online, migrations }) {
  let base = "Migrations de la base : liste illisible, regarder le dossier migrations";
  if (migrations) base = migrations.length ? `Migrations de la base : ${migrations.join(", ")}` : "Aucune migration de la base";
  return `## Version ${number}\n\n- En ligne maintenant : ${online}\n- ${base}`;
}

import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync, writeFileSync } from "node:fs";
import { blocked, cloudProblem, gitProblem, newer, onCloudflare, summary } from "./garde.mjs";
import { fetchSounds } from "./sons.mjs";

const PROD = "https://croute-que-croute.tartine-sauvage.workers.dev";
const FULL = /^\d+\.\d+\.\d+\+[0-9a-f]+$/;

const git = (...args) => execFileSync("git", args).toString();
const stop = (why) => {
  console.error(`Mise en ligne refusée : ${why}`);
  process.exit(1);
};

const dirty = onCloudflare()
  ? cloudProblem({ status: git("status", "--porcelain"), branch: process.env.WORKERS_CI_BRANCH })
  : gitProblem({ status: git("status", "--porcelain"), branch: git("rev-parse", "--abbrev-ref", "HEAD"), ahead: git("rev-list", "--count", "origin/master..HEAD") });
if (dirty) stop(dirty);
const board = await fetch(PROD + "/api/board").then((r) => (r.ok ? r.json() : null)).catch(() => null);
if (!board) stop("impossible de savoir si une soirée est ouverte.");
if (!FULL.test(board.version || "")) stop(`version en ligne illisible : ${String(board.version).slice(0, 40)}.`);
const busy = blocked(board, process.argv);
if (busy) stop(busy);
const { version: number } = JSON.parse(readFileSync("package.json", "utf8"));
const [online, commit] = board.version.split("+");
if (!newer(number, online)) stop(`la version ${online} est en ligne et package.json dit ${number} : monter le numéro (voir Versions dans le README).`);

try {
  for (const [file, bytes] of Object.entries(await fetchSounds(PROD))) writeFileSync(file, bytes);
} catch (e) {
  stop(e.message);
}

let migrations = null;
try {
  migrations = git("diff", "--name-only", "--diff-filter=A", commit, "HEAD", "--", "migrations").split("\n").filter(Boolean);
} catch {
  console.error(`Commit en ligne ${commit} introuvable : migrations pas listées.`);
}
const text = summary({ number, online, migrations });
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text + "\n");

import { execFileSync } from "node:child_process";
import { appendFileSync, readFileSync } from "node:fs";

const PROD = "https://croute-que-croute.tartine-sauvage.workers.dev";
const TRIES = 80, GAP_MS = 15000;

const { version: number } = JSON.parse(readFileSync("package.json", "utf8"));
const commit = execFileSync("git", ["rev-parse", "HEAD"]).toString().trim();
const ours = (version) => {
  const [n, short] = String(version).split("+");
  return n === number && !!short && commit.startsWith(short);
};

let online = null;
for (let i = 0; i < TRIES && !ours(online); i++) {
  if (i) await new Promise((ok) => setTimeout(ok, GAP_MS));
  online = await fetch(`${PROD}/api/board?suivi=${Date.now()}`, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)).then((b) => b?.version ?? online).catch(() => online);
}
if (!ours(online)) {
  console.error(`La version ${number} n'est pas en ligne après 20 min (en ligne : ${online}). Voir le contrôle « Workers Builds » du commit : Cloudflare a refusé ou échoué.`);
  process.exit(1);
}
console.log(`Version en ligne : ${online}`);
if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, `version=${online}\n`);

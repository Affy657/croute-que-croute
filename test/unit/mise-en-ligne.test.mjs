import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { cloudProblem, OFF_GIT, onCloudflare, summary } from "../../scripts/garde.mjs";
import { fetchSounds, print, PRINTS, saveSounds, soundProblem } from "../../scripts/sons.mjs";

const read = (file) => readFileSync(file, "utf8").replaceAll("\r\n", "\n");
const workflow = read(".github/workflows/mise-en-ligne.yml");
const jobs = Object.fromEntries(workflow.slice(workflow.indexOf("\njobs:\n") + 7).split(/\n(?= {2}\w+:\n)/).map((text) => [text.match(/ {2}(\w+):/)[1], text]));

const TWO = { "public/sfx/a.mp3": print(Buffer.from("a")), "public/music/b.m4a": print(Buffer.from("b")) };
const site = (bodies) => async (url) => new Response(bodies[new URL(url).pathname] ?? "absent", { status: new URL(url).pathname in bodies ? 200 : 404 });

test("chaque son hors git a son empreinte, ni plus ni moins", () => {
  assert.deepEqual(Object.keys(PRINTS).sort(), [...OFF_GIT].sort());
  assert.ok(Object.values(PRINTS).every((p) => /^[0-9a-f]{64}$/.test(p)));
});

test("sons repris en ligne depuis la racine du site", async () => {
  const got = await fetchSounds("https://exemple.test", site({ "/sfx/a.mp3": "a", "/music/b.m4a": "b" }), TWO);
  assert.deepEqual(Object.fromEntries(Object.entries(got).map(([f, b]) => [f, b.toString()])), { "public/sfx/a.mp3": "a", "public/music/b.m4a": "b" });
});

test("son en ligne absent ou différent : la mise en ligne s'arrête", async () => {
  await assert.rejects(fetchSounds("https://exemple.test", site({ "/sfx/a.mp3": "a" }), TWO), /b\.m4a : réponse 404/);
  await assert.rejects(fetchSounds("https://exemple.test", site({ "/sfx/a.mp3": "autre", "/music/b.m4a": "b" }), TWO), /a\.mp3 : le son en ligne/);
});

test("sons rangés dans un clone neuf, où leurs dossiers n'existent pas", () => {
  const root = mkdtempSync(join(tmpdir(), "sons-"));
  try {
    saveSounds({ "public/sfx/a.mp3": Buffer.from("a") }, root);
    assert.equal(readFileSync(join(root, "public/sfx/a.mp3"), "utf8"), "a");
  } finally {
    rmSync(root, { recursive: true });
  }
});

test("son changé sur le PC sans noter son empreinte : refus avec le nom du fichier", () => {
  const files = { "public/sfx/a.mp3": "a", "public/music/b.m4a": "neuf" };
  assert.match(soundProblem((f) => Buffer.from(files[f]), TWO), /b\.m4a/);
  assert.equal(soundProblem((f) => Buffer.from(f.endsWith("a.mp3") ? "a" : "b"), TWO), null);
  const deploy = read("scripts/deploy.mjs");
  assert.ok(deploy.indexOf("if (sound) stop(sound)") > 0 && deploy.indexOf("if (sound) stop(sound)") < deploy.indexOf("wrangler deploy"));
});

test("le résumé nomme la version et les migrations", () => {
  assert.match(summary({ number: "1.14.0", online: "1.13.2", migrations: ["migrations/0020_x.sql"] }), /Version 1\.14\.0[\s\S]*1\.13\.2[\s\S]*0020_x\.sql/);
  assert.match(summary({ number: "1.14.0", online: "1.13.2", migrations: [] }), /Aucune migration/);
  assert.match(summary({ number: "1.14.0", online: "1.13.2", migrations: null }), /illisible/);
});

test("la production attend les trois tests", () => {
  assert.deepEqual(Object.keys(jobs), ["pret", "tests", "safari", "equite", "production"]);
  assert.match(jobs.production, /needs: \[tests, safari, equite\]/);
  assert.doesNotMatch(jobs.production, /\n {4}if:|continue-on-error|always\(\)/);
  for (const name of ["tests", "safari", "equite"]) {
    assert.match(jobs[name], new RegExp(`needs: pret\n {4}uses: \\./\\.github/workflows/${name}\\.yml`));
    const own = read(`.github/workflows/${name}.yml`);
    assert.match(own, /\n {2}workflow_call:/);
    assert.match(own, new RegExp(`group: ${name}-\\$\\{\\{ github\\.workflow \\}\\}-`));
  }
});

test("la mise en ligne ne part qu'à la demande, contrôle avant l'envoi et vérification à la fin", () => {
  assert.doesNotMatch(workflow, /\n {2}(push|pull_request|schedule|pull_request_target):|secrets/);
  const order = ["npm run pret", "HEAD:refs/heads/production", "npm run suivre", "git tag", "npm run verif"].map((s) => jobs.production.indexOf(s));
  assert.ok(order[0] > 0);
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test("Cloudflare contrôle, migre puis met en ligne, et s'arrête au premier refus", () => {
  const { scripts } = JSON.parse(read("package.json"));
  assert.equal(scripts.livrer, "npm run pret && npm run db:remote && npm run deploy -- --sans-github");
  for (const file of ["pret", "migrer", "deploy"]) assert.match(read(`scripts/${file}.mjs`), /const dirty = onCloudflare\(\)\n {2}\? cloudProblem\([^\n]*WORKERS_CI_BRANCH[^\n]*\n {2}: gitProblem\([^\n]*\nif \(dirty\) stop\(dirty\);/);
});

test("Cloudflare ne met en ligne que la branche production, sans fichier modifié", () => {
  assert.equal(onCloudflare({ WORKERS_CI: "1" }), true);
  assert.equal(onCloudflare({}), false);
  assert.equal(cloudProblem({ status: "\n", branch: "production" }), null);
  assert.match(cloudProblem({ status: "", branch: "master" }), /que la branche production/);
  assert.match(cloudProblem({ status: "", branch: undefined }), /que la branche production/);
  assert.match(cloudProblem({ status: " M README.md\n", branch: "production" }), /pas enregistrés/);
});

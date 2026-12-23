import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { database } from "./d1.mjs";

const LAST_FREE = 15;
const ALLOWED = [];
const BREAKS = /\bDROP\s+TABLE\b|\bDROP\s+COLUMN\b|\bALTER\s+TABLE\s+\S+\s+DROP\b|\bRENAME\b/i;

const breaks = (sql) => BREAKS.test(sql.replace(/--.*$/gm, ""));
const number = (file) => Number(file.split("_")[0]);
const checked = (files) => files.filter((f) => f.endsWith(".sql") && number(f) > LAST_FREE && !ALLOWED.includes(f));

test("une migration laisse marcher la version d'avant : ni DROP TABLE, ni DROP COLUMN, ni RENAME après la 0015", () => {
  const files = checked(readdirSync("migrations"));
  assert.deepEqual(files.filter((f) => breaks(readFileSync(`migrations/${f}`, "utf8"))), []);
});

test("le contrôle ne regarde que les migrations au-dessus de la 0015", () => {
  assert.deepEqual(checked(["0015_sortis.sql", "0016_suite.sql", "0100_loin.sql", "lisezmoi.txt"]), ["0016_suite.sql", "0100_loin.sql"]);
});

test("le contrôle reconnaît chaque écriture qui casse la version d'avant", () => {
  for (const sql of ["DROP TABLE links;", "drop  table links;", "ALTER TABLE profiles DROP COLUMN client_id;", "alter table profiles\r\n  drop column client_id;", "ALTER TABLE profiles DROP client_id;", "ALTER TABLE profiles RENAME TO joueurs;", "ALTER TABLE profiles RENAME COLUMN pseudo TO nom;"]) assert.ok(breaks(sql), sql);
});

test("le contrôle laisse passer ce qui garde la version d'avant en marche", () => {
  for (const sql of ["ALTER TABLE profiles ADD COLUMN steps TEXT;", "CREATE INDEX runs_player ON runs (player_id);", "DROP INDEX runs_player;", "-- pas de DROP COLUMN ici\nCREATE TABLE sortis (token_hash TEXT PRIMARY KEY);"]) assert.ok(!breaks(sql), sql);
});

test("Premiers pas retiré : un succès de moins au compte de ceux qui l'avaient, sinon le serveur garde l'ancien nombre et l'étoile s'affiche à tort", () => {
  const { db } = database();
  const add = (id, look, progress) => db.prepare("INSERT INTO profiles (id, token, pseudo, pseudo_key, created_at, look, progress) VALUES (?1, ?1, ?1, ?1, 1, ?2, ?3)").run(id, look && JSON.stringify(look), progress && JSON.stringify(progress));
  add("avec", { ach: 34, head: "crown" }, { got: { t10: 5, t30: 5 } });
  add("sans", { ach: 3 }, { got: { zen: 5 } });
  add("zero", { ach: 0 }, { got: { t10: 5 } });
  add("neuf", null, null);
  db.exec(readFileSync("migrations/0018_premiers_pas.sql", "utf8"));
  const looks = Object.fromEntries(db.prepare("SELECT id, look FROM profiles").all().map((r) => [r.id, JSON.parse(r.look)]));
  assert.deepEqual(looks, { avec: { ach: 33, head: "crown" }, sans: { ach: 3 }, zero: { ach: 0 }, neuf: null });
});

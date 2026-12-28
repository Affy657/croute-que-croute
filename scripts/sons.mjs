import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

export const PRINTS = {
  "public/music/theme.m4a": "6c4a26c3f785f8c72a5d7ef5c03a5011ec42e4ffa73d893f45293abbc4113004",
  "public/sfx/death.mp3": "675ad30d0bc04281c4fe0d56e1df1e9b81bdf208b996a4fe0c4b1fda31531167",
  "public/sfx/first.mp3": "d2cb8c443c30d97fbc36729e0f696d6ed996f88b90e6fad340e5626da8573f0d",
  "public/sfx/near.mp3": "a3984012c5bd29857be2359106a90ebe77cd1fbe58109fe7d2b7800e53c585c8",
  "public/sfx/record.mp3": "c2819c730bb3096e8d13bdc47cb713d56d2ec9bbadfd4fb025ef06efaa8ec746",
  "public/sfx/start.mp3": "cb5f125ceea7f804da5166e5f31daaefd78721f72a2e183a7fcea5b625c05c1f"
};

export const print = (bytes) => createHash("sha256").update(bytes).digest("hex");

export function soundProblem(read, prints = PRINTS) {
  const wrong = Object.keys(prints).filter((file) => print(read(file)) !== prints[file]);
  return wrong.length ? `son différent de l'empreinte notée dans scripts/sons.mjs : ${wrong.join(", ")}. Son changé exprès : y noter la nouvelle (sha256).` : null;
}

export async function fetchSounds(base, ask = fetch, prints = PRINTS) {
  const got = {};
  for (const [file, want] of Object.entries(prints)) {
    const res = await ask(base + file.replace(/^public/, ""));
    if (!res.ok) throw new Error(`${file} : réponse ${res.status}`);
    got[file] = Buffer.from(await res.arrayBuffer());
    if (print(got[file]) !== want) throw new Error(`${file} : le son en ligne n'a pas l'empreinte notée dans scripts/sons.mjs. Son changé : mettre en ligne une fois depuis le PC.`);
  }
  return got;
}

export function saveSounds(sounds, root = ".") {
  for (const [file, bytes] of Object.entries(sounds)) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), bytes);
  }
}

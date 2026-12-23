import { fakeCtx } from "./env.mjs";
import { test } from "node:test";
import assert from "node:assert/strict";
import { drawToast, drawProjectile, drawTrail } from "../../public/js/app/sprites.js";
import { GEAR, PALETTE, SPREADS } from "../../public/js/shared/palette.js";
import { PROJECTILES, projectile } from "../../public/js/game/projectiles.js";
import { BODIES, PASSERS } from "../../public/js/app/planets.js";
import { layer } from "../../public/js/app/sky/kit.js";

const BARE = { x: 100, y: 100, tilt: 0.1, thrust: 0.4, spread: "butter", head: null, side: null, bread: null, aura: null };
const JUNK = ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf", "inconnu", "", 42, null, undefined];

function draw(look, splat = null) {
  const { ctx, log, bad } = fakeCtx();
  drawToast(ctx, { ...BARE, ...look }, splat);
  return { log: log.join("|"), bad };
}

const bare = draw({}).log;

for (const [kind, g] of Object.entries(GEAR)) {
  test(`objet « ${kind} » (${g.slot}) : se dessine, sans valeur invalide`, () => {
    const r = draw({ [g.slot]: kind });
    assert.notEqual(r.log, bare);
    assert.deepEqual(r.bad, []);
  });
}

for (const kind of Object.keys(SPREADS).filter((k) => k !== "butter")) {
  test(`garniture « ${kind} » : différente du beurre`, () => {
    const r = draw({ spread: kind });
    assert.notEqual(r.log, bare);
    assert.deepEqual(r.bad, []);
  });
}

for (const slot of ["head", "side", "bread", "aura", "spread"]) {
  test(`emplacement ${slot} : une valeur inventée ne plante pas et ne dessine rien`, () => {
    for (const junk of JUNK) assert.equal(draw({ [slot]: junk }).log, bare, `${slot} = ${String(junk)}`);
  });
}

test("tartine écrasée avec toute la tenue : pas d'erreur", () => {
  const look = Object.fromEntries(Object.entries(GEAR).map(([kind, g]) => [g.slot, kind]));
  const r = draw(look, [{ dx: 3, dy: 4, r: 5 }]);
  assert.deepEqual(r.bad, []);
});

test("éclaboussure : couleur de la garniture du couteau, confiture sinon", () => {
  const fills = (kind) => {
    const { ctx } = fakeCtx(), seen = [];
    drawToast(new Proxy(ctx, { set: (o, k, v) => { if (k === "fillStyle") seen.push(v); return Reflect.set(o, k, v); } }), BARE, [{ dx: 3, dy: 4, r: 5, kind }]);
    return seen;
  };
  assert.ok(fills("slime").includes(SPREADS.slime.color));
  assert.ok(!fills("slime").includes(PALETTE.jam));
  for (const kind of [null, undefined, "constructor"]) assert.ok(fills(kind).includes(PALETTE.jam));
});

for (const kind of Object.keys(PROJECTILES)) {
  test(`arme « ${kind} » : se dessine avec sa traînée`, () => {
    const { ctx, log, bad } = fakeCtx();
    const o = projectile(kind, 120, 80, 300, 600, kind === "whisk" ? 4 : 0);
    drawTrail(ctx, o);
    drawProjectile(ctx, o);
    assert.ok(log.length > 10);
    assert.deepEqual(bad, []);
  });
}

for (const [kind, p] of Object.entries(PASSERS).filter(([, p]) => p.trail)) {
  test(`traînée « ${kind} » : garde la transparence de la comète`, () => {
    const { ctx, log } = fakeCtx();
    ctx.globalAlpha = 0.7;
    p.trail(ctx, 120, 40);
    const alphas = log.filter((l) => l.startsWith("globalAlpha=")).map((l) => Number(l.slice(12)));
    assert.ok(alphas.every((a) => a <= 0.7), alphas.join(", "));
    assert.equal(ctx.globalAlpha, 0.7);
  });
}

for (const [group, list] of Object.entries(BODIES)) {
  list.forEach((b, i) => {
    test(`planète ${b.name ? "« " + b.name + " »" : group + " n° " + (i + 1)} : se dessine, immobile ou en mouvement, sans valeur invalide`, () => {
      for (const clock of [0, 1.5]) {
        const { ctx, log, bad } = fakeCtx();
        b.draw(ctx, 40, clock);
        assert.ok(log.length > 5);
        assert.deepEqual(bad, []);
      }
    });
  });
}

for (const kind of Object.keys(PASSERS)) {
  test(`objet qui passe « ${kind} » : se dessine, sans valeur invalide`, () => {
    const { ctx, log, bad } = fakeCtx();
    PASSERS[kind].draw(ctx, 40, 1.5);
    assert.ok(log.length > 5);
    assert.deepEqual(bad, []);
  });
}

test("couteau tartiné de chaque garniture : pas d'erreur", () => {
  for (const spread of Object.keys(SPREADS)) {
    const { ctx, bad } = fakeCtx();
    drawProjectile(ctx, projectile("knife", 120, 80, 0, 600, 0, { spread }));
    assert.deepEqual(bad, [], spread);
  }
});

test("images gardées : un emplacement par taille, une clé par dessin", () => {
  const sizes = new Map(), drawings = new Map();
  const still = (_, slot, key, box, draw) => {
    const { ctx } = fakeCtx(), calls = [];
    draw(new Proxy({}, {
      get: (__, k) => {
        const v = ctx[k];
        return typeof v === "function" ? (...args) => (calls.push([k, ...args]), v(...args)) : v;
      },
      set: (__, k, v) => (calls.push([k, v]), Reflect.set(ctx, k, v))
    }));
    const ops = JSON.stringify(calls), id = slot + " / " + key;
    assert.deepEqual(box, sizes.get(slot) || box, slot);
    assert.equal(ops, drawings.get(id) || ops, id);
    sizes.set(slot, box);
    drawings.set(id, ops);
  };
  const spreads = Object.keys(SPREADS), inSlot = (slot) => [null, ...Object.keys(GEAR).filter((k) => GEAR[k].slot === slot)];
  const marks = [[], [{ a: 0.5, len: 8 }], [{ a: 0.5, len: 8 }, { a: 2.6, len: 9 }], [{ a: 1.5, len: 8 }]];
  const { ctx } = fakeCtx();
  const wear = (look) => drawToast(ctx, { ...BARE, ...look }, null, PALETTE, false, still);
  for (const bread of inSlot("bread")) {
    for (const spread of spreads) wear({ bread, spread });
    for (const head of inSlot("head")) for (const scars of marks) wear({ bread, head, scars });
  }
  for (const kind of Object.keys(PROJECTILES)) for (const spread of [null, ...spreads]) {
    const o = projectile(kind, 120, 80, 300, 600, kind === "whisk" ? 4 : 0, { spread });
    drawTrail(ctx, o, PALETTE, still);
    drawProjectile(ctx, o, PALETTE, still);
  }
  assert.ok(sizes.size > Object.keys(PROJECTILES).length + 2);
});

test("partie fixe gardée en image : redessinée quand la taille change, pas quand elle tourne", () => {
  const create = document.createElement;
  document.createElement = () => ({ width: 0, height: 0, getContext: () => fakeCtx().ctx });
  let drawn = 0;
  const show = (angle, scale, r = 40) => {
    const ctx = { getTransform: () => ({ a: Math.cos(angle) * scale, b: Math.sin(angle) * scale }), drawImage: () => {} };
    layer(ctx, "essai", r, 1, () => drawn++);
  };
  for (let i = 0; i < 200; i++) show(i * 0.37, 1.7);
  assert.equal(drawn, 1);
  show(0, 2);
  show(0, 2, 41);
  assert.equal(drawn, 3);
  document.createElement = create;
});

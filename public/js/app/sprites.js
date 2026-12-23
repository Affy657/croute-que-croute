import { GEAR, PALETTE, SPREADS } from "../shared/palette.js";
import { clamp, FH, FW, HIT_R, NEAR } from "../game/field.js";
import { PROJECTILES } from "../game/projectiles.js";
import { AURAS } from "./art/auras.js";
import { BREADS } from "./art/breads.js";
import { PROJECTILE_SPRITES } from "./art/cutlery.js";
import { hat, HATS } from "./art/hats.js";
import { jet, own, rr, TAU, toastPath } from "./art/kit.js";
import { SIDES } from "./art/sides.js";
import { direct } from "./art/stamps.js";
import { topping } from "./art/spreads.js";

const TRAIL_MIN = 380, TRAIL_K = 0.25, TRAIL_MAX = 90;

/** @param {Ctx} ctx @param {number[]} lanes @param {Pal} C */
function streak(ctx, lanes, C) {
  const g = ctx.createLinearGradient(0, 0, -TRAIL_MAX, 0);
  g.addColorStop(0, C.trail);
  g.addColorStop(1, C["trail-end"]);
  ctx.strokeStyle = g;
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  for (const y of lanes) {
    ctx.moveTo(0, y);
    ctx.lineTo(-TRAIL_MAX, y);
  }
  ctx.stroke();
}

/** @param {Ctx} ctx @param {Shot} o @param {Still} [still] */
export function drawTrail(ctx, o, C = PALETTE, still = direct) {
  const v = Math.hypot(o.vx, o.vy), len = Math.min(TRAIL_MAX, (v - TRAIL_MIN) * TRAIL_K);
  if (len < 4) return;
  const across = PROJECTILES[o.kind].across;
  const back = o.spin ? 0 : across ? o.rad : o.len / 2 - 4, half = across ? 0.32 * o.len : o.spin ? 0.8 * o.rad : 0;
  const lanes = across ? [-half, 0, half] : o.spin ? [-half, half] : [0], key = "trail:" + half;
  ctx.save();
  ctx.translate(o.x - (o.vx / v) * back, o.y - (o.vy / v) * back);
  ctx.rotate(Math.atan2(o.vy, o.vx));
  ctx.scale(len / TRAIL_MAX, 1);
  still(ctx, key, key, [-TRAIL_MAX - 3, -half - 3, TRAIL_MAX + 6, 2 * half + 6], (c) => streak(c, lanes, C));
  ctx.restore();
}

const ROLL_STEPS = 8, ROLL_K = 0.08;
/** @type {Record<string, number>} */
const SHOT_HALF = { knife: 9, fork: 10, rolling: 13.5, whisk: 12, cleaver: 14.5, bread: 7 };
/** @type {Record<string, Box4>} */
const SHOT_BOX = Object.fromEntries(Object.entries(PROJECTILES).map(([kind, p]) => [kind, [-p.len / 2 - 3, -SHOT_HALF[kind], p.len + 6, 2 * SHOT_HALF[kind]]]));

/** @param {ShotArt} o */
function shotKey(o) {
  if (!PROJECTILES[o.kind].across) return o.spread ? o.kind + ":" + o.spread : o.kind;
  return o.kind + ":" + Math.floor(((((o.x + o.y) * ROLL_K) % 1) + 1) % 1 * ROLL_STEPS);
}

/** @param {Ctx} ctx @param {ShotArt} o @param {Still} [still] */
export function drawProjectile(ctx, o, C = PALETTE, still = direct) {
  const key = shotKey(o);
  ctx.save();
  ctx.translate(o.x, o.y);
  ctx.rotate(o.a);
  still(ctx, key, key, SHOT_BOX[o.kind], (c) => PROJECTILE_SPRITES[o.kind](c, o, C));
  ctx.restore();
}

const BADGE_R = 15, ICON = 2 * BADGE_R - 6, ARROW = 9;

/** @param {Ctx} ctx @param {ShotArt} o @param {number} a @param {Pal} C @param {Still} still */
function badgeIcon(ctx, o, a, C, still) {
  const s = ICON / o.len;
  ctx.save();
  ctx.scale(s, s);
  drawProjectile(ctx, { ...o, x: 0, y: 0, a }, C, still);
  ctx.restore();
}

/** @param {Ctx} ctx @param {Warn} w @param {Pal} C @param {Still} still */
function fanIcon(ctx, w, C, still) {
  const picks = [w.obs[0], w.obs[w.obs.length >> 1], w.obs[w.obs.length - 1]];
  const back = -ICON / 2;
  for (const o of picks) {
    const d = o.a - w.a, half = ICON / 2;
    ctx.save();
    ctx.rotate(w.a);
    ctx.translate(back + Math.cos(d) * half, Math.sin(d) * half);
    badgeIcon(ctx, o, d, C, still);
    ctx.restore();
  }
}

/** @param {Ctx} ctx @param {LiveWarn} w @param {number} clock @param {number} now @param {Pal} [C] @param {Zone | null} [avoid] @param {Still} [still] */
export function drawWarn(ctx, w, clock, now, C = PALETTE, avoid = null, still = direct) {
  if (now < w.born) return;
  const r = BADGE_R;
  const x = clamp(w.x, r + 3, FW - r - 3);
  let y = clamp(w.y, r + 3, FH - r - 3);
  if (avoid && x + r > avoid.x0 && x - r < avoid.x1 && y - r < avoid.y1) y = avoid.y1 + r;
  const done = clamp((now - w.born) / (w.at - w.born), 0, 1);
  const o = w.obs[0];
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = 0.82 + 0.18 * Math.sin(clock * 18);
  ctx.lineJoin = "round";
  ctx.save();
  ctx.rotate(w.a);
  ctx.fillStyle = C.flame;
  ctx.strokeStyle = C.void;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(r + ARROW, 0);
  ctx.lineTo(r - 1, -7);
  ctx.lineTo(r - 1, 7);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = C.void;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255, 122, 26, 0.35)";
  ctx.stroke();
  ctx.strokeStyle = C.flame;
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, -Math.PI / 2 + done * Math.PI * 2);
  ctx.stroke();
  if (w.obs.length > 2) fanIcon(ctx, w, C, still);
  else badgeIcon(ctx, o, o.spin ? o.a + clock * o.spin : o.a, C, still);
  ctx.restore();
}

/** @param {Ctx} ctx @param {Toast} t @param {number} w @param {number} h @param {Pal} C */
function thrusters(ctx, t, w, h, C) {
  for (const side of [-1, 1]) {
    const bx = side * w * 0.3, by = h / 2;
    jet(ctx, bx, by + 5, 4.4, 12 + t.thrust * 13 + Math.random() * 5, C);
    ctx.fillStyle = C.steel;
    ctx.strokeStyle = C.void;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    rr(ctx, bx - 5, by - 8, 10, 14, 3);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C["steel-mid"];
    ctx.fillRect(bx + 1.6, by, 2.5, 3);
    ctx.fillStyle = C["steel-light"];
    ctx.fillRect(bx - 3.4, by, 1.8, 3);
    ctx.fillStyle = C.copper;
    ctx.fillRect(bx - 4.1, by + 3, 8.2, 1.7);
  }
}

/** @param {Ctx} ctx @param {Scar[]} list @param {number} w @param {number} h @param {Pal} C @param {boolean} round */
function scars(ctx, list, w, h, C, round) {
  ctx.save();
  if (round) roundPath(ctx);
  else toastPath(ctx, w, h);
  ctx.clip();
  ctx.fillStyle = C.handle;
  for (const s of list) {
    const c = Math.cos(s.a), n = Math.sin(s.a);
    const edge = round ? ROUND_R : 1 / Math.max(Math.abs(c) / (w / 2), Math.abs(n) / (n < 0 ? h * 0.55 : h / 2));
    const out = edge + 3, tip = edge - s.len;
    ctx.beginPath();
    ctx.moveTo(c * out - n * 2.6, n * out + c * 2.6);
    ctx.lineTo(c * out + n * 2.6, n * out - c * 2.6);
    ctx.lineTo(c * tip, n * tip);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

const ROUND_R = 21, ROUND_SPREAD = 0.82, NEAR_CRUMBS = 14, NEAR_SPIN_MS = 9000, NEAR_GLOW = 0.34;

/** @param {Ctx} ctx */
function roundPath(ctx) {
  ctx.beginPath();
  ctx.arc(0, 0, ROUND_R, 0, TAU);
}

/** @param {Ctx} ctx @param {Pal} C */
function nearZone(ctx, C) {
  const outer = HIT_R + NEAR, spin = (performance.now() / NEAR_SPIN_MS) * TAU;
  ctx.save();
  const glow = ctx.createRadialGradient(0, 0, HIT_R, 0, 0, outer);
  glow.addColorStop(0, C.mustard);
  glow.addColorStop(1, "rgba(255, 207, 51, 0)");
  ctx.fillStyle = glow;
  ctx.globalAlpha = NEAR_GLOW;
  ctx.beginPath();
  ctx.arc(0, 0, outer, 0, TAU);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = C.crumb;
  ctx.strokeStyle = C.crust;
  ctx.lineWidth = 0.9;
  for (let i = 0; i < NEAR_CRUMBS; i++) {
    const a = spin + (i / NEAR_CRUMBS) * TAU, size = 1.5 + (i % 3) * 0.4;
    ctx.save();
    ctx.translate(Math.cos(a) * outer, Math.sin(a) * outer);
    ctx.rotate(a * 2 + i);
    ctx.beginPath();
    rr(ctx, -size, -size * 0.8, size * 2, size * 1.6, size * 0.6);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

const SIDE_REACH = { boosters: 31, cutlery: 32, sixseven: 44, bat: 50 }, SIDE_BAND = 20, OUTLINE = 2;

/** @param {Ctx} ctx @param {Toast} t */
export function drawAura(ctx, t, C = PALETTE) {
  const aura = own(AURAS, t.aura);
  if (!aura) return;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(t.tilt);
  aura.back(ctx, performance.now() / 1000, C, t.bread === "hitbox");
  ctx.restore();
}

const CRUST_SHADE = "rgba(58, 16, 24, 0.3)", CRUST_GLEAM = "rgba(255, 236, 200, 0.5)", CRUMB_TOAST = "rgba(190, 104, 40, 0.24)";
export const PORES = [[-10, -7, 1.7, 1.2, 0.5], [9, -9, 1.3, 1.3, 0], [-9, 10, 1.4, 1.1, -0.4], [10, 9, 1.8, 1.2, 0.7], [1, -12, 1.2, 1, 0], [-13, 2, 0.9, 0.7, 0], [12.5, 0, 0.9, 0.9, 0], [-3, 14.5, 1.1, 0.8, 0.2], [-6, -13, 0.7, 0.7, 0], [4, 12, 0.7, 0.6, 0]];

/** @param {Ctx} ctx @param {(c: Ctx) => void} body @param {number} x @param {number} y @param {number} k @param {string} color */
function layer(ctx, body, x, y, k, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  body(ctx);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

/** @param {Ctx} ctx @param {Splash[]} list @param {Pal} C */
function smear(ctx, list, C) {
  /** @param {number} grow */
  const blobs = (grow) => {
    ctx.beginPath();
    for (const b of list) {
      ctx.moveTo(b.dx + b.r + grow, b.dy);
      ctx.arc(b.dx, b.dy, b.r + grow, 0, TAU);
    }
    ctx.fill();
  };
  const color = own(SPREADS, list[0].kind)?.color || C.jam;
  ctx.fillStyle = C.void;
  blobs(1.6);
  ctx.fillStyle = color;
  blobs(0);
  ctx.fillStyle = CRUST_GLEAM;
  for (const b of list) {
    ctx.beginPath();
    ctx.ellipse(b.dx - b.r * 0.35, b.dy - b.r * 0.4, b.r * 0.32, b.r * 0.16, -0.6, 0, TAU);
    ctx.fill();
  }
}

const TOAST_W = 40, TOAST_H = 42, /** @type {Box4} */ BREAD_BOX = [-24, -28, 48, 54], /** @type {Box4} */ HAT_BOX = [-34, -52, 76, 82];

/** @param {Ctx} ctx @param {Toast} t @param {(c: Ctx) => void} body @param {number} s @param {Pal} C */
function slice(ctx, t, body, s, C) {
  const bread = /** @type {Required<GearItem> | null} */ (own(GEAR, t.bread)), round = t.bread === "hitbox", crust = bread ? bread.crust : C.crust, crumb = bread ? bread.crumb : C.crumb;
  ctx.lineJoin = "round";
  body(ctx);
  ctx.fillStyle = crust;
  ctx.fill();
  ctx.lineWidth = 2.2 / s;
  ctx.strokeStyle = C.void;
  ctx.stroke();
  ctx.fillStyle = CRUST_SHADE;
  ctx.fill();
  layer(ctx, body, -0.7, -0.6, 0.93, crust);
  layer(ctx, body, -0.3, 1.6, 0.82, CRUST_SHADE);
  layer(ctx, body, 0, 2, 0.78, crumb);
  layer(ctx, body, 0, 2, 0.78, CRUMB_TOAST);
  layer(ctx, body, 0.2, 2.2, 0.69, crumb);
  if (!round) {
    ctx.strokeStyle = CRUST_GLEAM;
    ctx.lineWidth = 1.7;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.ellipse(-10.5, -14.5, 7.6, 7, -0.2, Math.PI * 1.02, Math.PI * 1.55);
    ctx.stroke();
  }
  ctx.fillStyle = crust;
  ctx.globalAlpha = 0.5;
  for (const [px, py, rx, ry, a] of PORES) {
    ctx.beginPath();
    ctx.ellipse(px, py, rx, ry, a, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (own(BREADS, t.bread)) BREADS[/** @type {string} */ (t.bread)](ctx, TOAST_W, TOAST_H, C);
  ctx.save();
  ctx.scale(round ? ROUND_SPREAD : 1, round ? ROUND_SPREAD : 1);
  topping(ctx, t.spread, C);
  ctx.restore();
}

/** @param {Ctx} ctx @param {Toast} t @param {Splash[] | null} splat @param {Still} [still] */
export function drawToast(ctx, t, splat, C = PALETTE, aura = true, still = direct) {
  const w = TOAST_W, h = TOAST_H, round = t.bread === "hitbox", s = round ? HIT_R / ROUND_R : 1, marks = t.scars || [];
  const body = round ? roundPath : /** @param {Ctx} c */ (c) => toastPath(c, w, h), front = !splat && own(AURAS, t.aura)?.front;
  if (aura && !splat) drawAura(ctx, t, C);
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(splat ? 0.5 : t.tilt);
  ctx.lineJoin = "round";
  if (round && !splat) nearZone(ctx, C);
  ctx.scale(s, s);
  if (!splat) thrusters(ctx, t, w, h, C);
  if (!splat && own(SIDES, t.side)) SIDES[/** @type {string} */ (t.side)](ctx, t, C);
  still(ctx, "toast:body", t.bread + ":" + t.spread, BREAD_BOX, (c) => slice(c, t, body, s, C));
  if (front) {
    const reach = own(SIDE_REACH, t.side) || (round ? 0 : w / 2 + OUTLINE), near = (HIT_R + NEAR) / s;
    ctx.save();
    body(ctx);
    if (reach) ctx.rect(-reach, -SIDE_BAND, reach * 2, SIDE_BAND * 2);
    if (round) {
      ctx.moveTo(near, 0);
      ctx.arc(0, 0, near, 0, TAU);
    }
    ctx.clip();
    ctx.scale(1 / s, 1 / s);
    front(ctx, performance.now() / 1000, C);
    ctx.restore();
  }
  if (marks.length || own(HATS, t.head)) still(ctx, "toast:head", t.head + ":" + round + ":" + marks.length + ":" + (marks[0]?.a || 0), HAT_BOX, (c) => {
    if (marks.length) scars(c, marks, w, h, C, round);
    hat(c, t.head, C);
  });
  if (splat && splat.length) smear(ctx, splat, C);
  ctx.restore();
}

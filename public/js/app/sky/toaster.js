import { SKY } from "../../shared/palette.js";
import { rr, toastPath } from "../art/kit.js";
import { clipped, disc, INK, ink, layer, onSphere, rims, TAU } from "./kit.js";

const POP_S = 6, DROP_S = 0.5, POP_AT = 5, SNAP_S = 0.12, EJECT = 0.6, SHOWN_AT = 3.5, WISPS = 3;
/** @type {[y: number, half: number, bread: number, delay: number, turn: number][]} */
const SLOTS = [[-0.79, 0.32, 0.46, 0.12, 1], [-0.53, 0.43, 0.6, 0, -1]];
const SAG = 0.06, GAP = 0.13, LEVER = { x: 0.74, y: 0.08, travel: 0.2 };

/** @param {string} c */
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** @param {string} a @param {string} b @param {number} t */
function mix(a, b, t) {
  const A = hex(a), B = hex(b);
  return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * t)).join(",")})`;
}

/** @param {number} clock @param {number} delay */
const cycle = (clock, delay) => (((clock + SHOWN_AT - delay) % POP_S) + POP_S) % POP_S;

/** @param {number} clock @param {number} delay */
function grill(clock, delay) {
  const k = cycle(clock, delay);
  if (k < DROP_S) {
    const e = k / DROP_S;
    return { done: 0, lift: -0.35 * (1 - e) * (1 - e), fade: e, turn: 0 };
  }
  if (k < POP_AT) return { done: (k - DROP_S) / (POP_AT - DROP_S), lift: 0, fade: 1, turn: 0 };
  const e = (k - POP_AT) / (POP_S - POP_AT);
  return { done: 1, lift: EJECT * Math.sin((e * Math.PI) / 2), fade: 1 - e * e, turn: e };
}

/** @param {number} clock */
function lever(clock) {
  const k = cycle(clock, 0);
  return k < DROP_S ? 1 - k / DROP_S : k < POP_AT ? 0 : Math.min(1, (k - POP_AT) / SNAP_S);
}

/** @type {Art} */
function chrome(ctx, r) {
  const T = SKY.toaster;
  clipped(ctx, r, () => {
    const sky = ctx.createLinearGradient(0, -r, 0, r * 0.15);
    sky.addColorStop(0, T.sky);
    sky.addColorStop(0.7, T.skyLight);
    sky.addColorStop(1, T.horizon);
    ctx.fillStyle = sky;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    const ground = ctx.createLinearGradient(0, r * 0.08, 0, r);
    ground.addColorStop(0, T.ground);
    ground.addColorStop(1, T.groundLight);
    ctx.fillStyle = ground;
    ctx.beginPath();
    ctx.ellipse(0, r * 0.98, r * 1.6, r * 0.9, 0, 0, TAU);
    ctx.fill();
    const edge = ctx.createRadialGradient(-r * 0.15, -r * 0.15, r * 0.55, 0, 0, r);
    edge.addColorStop(0, SKY.lit);
    edge.addColorStop(1, T.rim);
    ctx.fillStyle = edge;
    ctx.fillRect(-r, -r, 2 * r, 2 * r);
    ctx.fillStyle = T.shine;
    ctx.save();
    ctx.translate(-r * 0.7, -r * 0.3);
    ctx.rotate(-1.15);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.2, r * 0.07, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
    disc(ctx, -r * 0.76, -r * 0.04, r * 0.035);
    rims(ctx, r);
  });
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink(r);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.stroke();
}

/** @param {Ctx} ctx @param {number} x @param {number} y @param {number} w @param {number} a @param {number} done */
function bread(ctx, x, y, w, a, done) {
  const T = SKY.toaster, k = w / 40;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(a);
  ctx.scale(k, k);
  ctx.lineWidth /= k;
  toastPath(ctx, 40, 42);
  ctx.fillStyle = mix(T.rawCrust, T.crust, done);
  ctx.fill();
  ctx.stroke();
  ctx.translate(0, 2);
  ctx.scale(0.78, 0.78);
  toastPath(ctx, 40, 42);
  const g = ctx.createRadialGradient(-8, -10, 2, 0, 0, 30);
  g.addColorStop(0, mix(T.raw, T.crumb, done));
  g.addColorStop(1, mix(T.raw, T.toasted, done));
  ctx.fillStyle = g;
  ctx.fill();
  ctx.restore();
}

/** @param {Ctx} ctx @param {number} r @param {number} y @param {number} half */
function slit(ctx, r, y, half) {
  ctx.moveTo(-half * r, (y + SAG) * r);
  ctx.quadraticCurveTo(0, (y - SAG) * r, half * r, (y + SAG) * r);
}

/** @param {Ctx} ctx @param {number} r @param {number} y @param {number} half */
function slot(ctx, r, y, half) {
  const T = SKY.toaster, glow = ctx.createLinearGradient(-half * r, 0, half * r, 0);
  glow.addColorStop(0, T.glowDark);
  glow.addColorStop(0.5, T.glow);
  glow.addColorStop(1, T.glowDark);
  ctx.lineCap = "round";
  for (const [color, wide, down] of /** @type {[string | CanvasGradient, number, number][]} */ ([[T.horizon, GAP * 1.5, 0.012], [T.slot, GAP * 1.2, 0], [glow, GAP * 0.45, -0.015]])) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide * r;
    ctx.beginPath();
    slit(ctx, r, y + down, half);
    ctx.stroke();
  }
}

/** @param {Ctx} ctx @param {number} x @param {number} y @param {number} r @param {number} clock @param {number} heat @param {number} seed */
function steam(ctx, x, y, r, clock, heat, seed) {
  const base = ctx.globalAlpha;
  ctx.fillStyle = SKY.toaster.smoke;
  for (let j = 0; j < WISPS; j++) {
    const p = (((clock * 0.5 + j / WISPS + seed) % 1) + 1) % 1;
    ctx.globalAlpha = base * heat * (1 - p) * 0.75;
    disc(ctx, x + Math.sin(p * 7 + j * 2) * r * 0.06, y - r * (0.3 + p * 0.55), r * (0.05 + p * 0.09));
  }
  ctx.globalAlpha = base;
}

/** @param {Ctx} ctx @param {number} r */
function cord(ctx, r) {
  const T = SKY.toaster;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  for (const [color, wide] of /** @type {[string, number][]} */ ([[INK, 0.1], [T.cord, 0.05]])) {
    ctx.strokeStyle = color;
    ctx.lineWidth = wide * r;
    ctx.beginPath();
    ctx.moveTo(-r * 0.8, r * 0.45);
    ctx.bezierCurveTo(-r * 1.3, r * 0.62, -r * 1.42, r * 0.1, -r * 1.2, r * 0.08);
    ctx.bezierCurveTo(-r * 0.98, r * 0.06, -r * 1.12, r * 0.6, -r * 1.36, r * 0.78);
    ctx.stroke();
  }
  ctx.save();
  ctx.translate(-r * 1.36, r * 0.78);
  ctx.rotate(0.7);
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink(r) * 0.8;
  ctx.fillStyle = T.horizon;
  for (const y of [-0.07, 0.03]) {
    ctx.beginPath();
    rr(ctx, -r * 0.25, y * r, r * 0.14, r * 0.04, r * 0.015);
    ctx.fill();
    ctx.stroke();
  }
  ctx.fillStyle = T.bakeliteLight;
  ctx.beginPath();
  rr(ctx, -r * 0.13, -r * 0.11, r * 0.17, r * 0.22, r * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/** @param {Ctx} ctx @param {number} r */
function feet(ctx, r) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink(r);
  ctx.fillStyle = SKY.toaster.bakeliteLight;
  for (const side of [-1, 1]) {
    ctx.beginPath();
    rr(ctx, side * r * 0.48 - r * 0.15, r * 0.78, r * 0.3, r * 0.28, r * 0.08);
    ctx.fill();
    ctx.stroke();
  }
}

/** @type {Art} */
function shell(ctx, r) {
  const T = SKY.toaster;
  cord(ctx, r);
  feet(ctx, r);
  chrome(ctx, r);
  for (const [y, half] of SLOTS) slot(ctx, r, y, half);
  onSphere(ctx, r, LEVER.x, LEVER.y, () => {
    ctx.fillStyle = T.horizon;
    ctx.beginPath();
    rr(ctx, -r * 0.075, -r * 0.31, r * 0.15, r * 0.62, r * 0.075);
    ctx.fill();
    ctx.fillStyle = T.slot;
    ctx.beginPath();
    rr(ctx, -r * 0.045, -r * 0.28, r * 0.09, r * 0.56, r * 0.045);
    ctx.fill();
  });
  onSphere(ctx, r, 0.12, 0.52, (light) => {
    ctx.fillStyle = T.horizon;
    disc(ctx, 0, 0, r * 0.15);
    ctx.fillStyle = T.bakelite;
    disc(ctx, 0, 0, r * 0.11);
    ctx.strokeStyle = T.shine;
    ctx.lineCap = "round";
    ctx.lineWidth = r * 0.03;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(light + 2.2) * r * 0.08, Math.sin(light + 2.2) * r * 0.08);
    ctx.stroke();
  });
}

/** @param {Ctx} ctx @param {number} r @param {number} hop */
function handle(ctx, r, hop) {
  const T = SKY.toaster, x = (LEVER.x - 0.09) * r, y = (LEVER.y + LEVER.travel * (1 - 2 * hop)) * r, h = r * 0.15;
  ctx.fillStyle = T.bakelite;
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink(r);
  ctx.beginPath();
  rr(ctx, x, y - h / 2, r * 0.36, h, h * 0.45);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = T.bakeliteLight;
  ctx.beginPath();
  ctx.ellipse(x + r * 0.3, y, h * 0.24, h * 0.4, 0, 0, TAU);
  rr(ctx, x + r * 0.05, y - h * 0.34, r * 0.18, h * 0.2, h * 0.1);
  ctx.fill();
}

/** @type {Move} */
export function toaster(ctx, r, clock) {
  layer(ctx, "toaster", r, 1.7, shell);
  for (const [y, half, wide, delay, turn] of SLOTS) {
    const g = grill(clock, delay);
    ctx.strokeStyle = INK;
    ctx.lineWidth = ink(r);
    ctx.save();
    ctx.beginPath();
    slit(ctx, r, y, half * 1.2);
    ctx.lineTo(2 * r, -4 * r);
    ctx.lineTo(-2 * r, -4 * r);
    ctx.closePath();
    ctx.clip();
    ctx.globalAlpha *= g.fade;
    bread(ctx, 0, (y - 0.04 - g.lift) * r, wide * r, turn * 0.4 * g.turn, g.done);
    ctx.restore();
    if (g.lift === 0) steam(ctx, 0, y * r, r, clock, g.done, delay);
  }
  handle(ctx, r, lever(clock));
}

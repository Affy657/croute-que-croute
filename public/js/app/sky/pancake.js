import { SKY } from "../../shared/palette.js";
import { rr } from "../art/kit.js";
import { crater } from "./classic.js";
import { ball, clipped, INK, ink, onSphere, TAU, tone } from "./kit.js";
import { speaker } from "./music.js";

const VIEW = 0.3;
const GLOBE = { x: -0.34, y: -0.1, r: 0.9 }, MOON = { x: 1.2, y: 0.78, r: 0.16 };
const CRATERS = [[-0.28, -0.6, 0.17], [-0.62, -0.42, 0.09], [0.12, -0.8, 0.1], [-0.3, 0.12, 0.1], [-0.66, 0.42, 0.08], [-0.2, 0.62, 0.15], [0.1, -0.35, 0.12]];
const STACK = { x: 0.4, y: 0.86, w: 0.66, t: 0.15, shifts: [0, 0.05, -0.03, 0.04, -0.04, 0.02, 0] };
const SNACK = { x: -0.62, y: 1.0, w: 0.25, t: 0.075, shifts: [0, 0.05, -0.02] };
const RIM = 0.92, BACK = [[1, -0.5], [0.8, -0.95], [0.35, -0.7], [0, -0.98], [-0.45, -0.72], [-0.85, -0.85], [-1, -0.3]];
const DRIPS = [[-0.7, 1.4, 0.13], [-0.36, 2.9, 0.18], [0.02, 1.1, 0.13], [0.4, 2.2, 0.17], [0.76, 1, 0.12]];

/** @param {Ctx} ctx @param {number} x @param {number} y @param {number} w @param {number} t */
function cake(ctx, x, y, w, t) {
  const P = SKY.pancake, e = w * VIEW, puff = t * 0.32, side = ctx.createLinearGradient(x - w, 0, x + w, 0);
  side.addColorStop(0, P.side);
  side.addColorStop(0.3, P.sideLight);
  side.addColorStop(1, P.side);
  const shape = () => {
    ctx.beginPath();
    ctx.ellipse(x, y - t, w, e, 0, Math.PI, TAU);
    ctx.quadraticCurveTo(x + w + puff * 2, y - t / 2, x + w, y);
    ctx.ellipse(x, y, w, e, 0, 0, Math.PI);
    ctx.quadraticCurveTo(x - w - puff * 2, y - t / 2, x - w, y - t);
    ctx.closePath();
  };
  shape();
  ctx.fillStyle = side;
  ctx.fill();
  ctx.stroke();
  const alpha = ctx.globalAlpha, lip = w + puff * 0.55 - ctx.lineWidth * 0.5;
  ctx.fillStyle = P.edge;
  ctx.globalAlpha = alpha * 0.75;
  ctx.beginPath();
  ctx.ellipse(x, y - t * 0.7, lip, e, 0, 0, Math.PI);
  ctx.ellipse(x, y - t * 0.36, lip, e, 0, Math.PI, 0, true);
  ctx.closePath();
  ctx.fill();
  ctx.globalAlpha = alpha;
}

/** @param {Ctx} ctx @param {number} r @param {typeof STACK} S */
function pile(ctx, r, { x, y, w, t, shifts }) {
  const P = SKY.pancake, top = (y - shifts.length * t) * r, tx = (x + shifts[shifts.length - 1] * w) * r, e = w * VIEW * r;
  shifts.forEach((dx, i) => cake(ctx, (x + dx * w) * r, (y - i * t) * r, w * (1 - 0.03 * (i % 2)) * r, t * r));
  const face = ctx.createRadialGradient(tx - w * r * 0.35, top - e * 0.4, w * r * 0.05, tx, top, w * r);
  face.addColorStop(0, P.topLight);
  face.addColorStop(1, P.top);
  ctx.fillStyle = face;
  ctx.beginPath();
  ctx.ellipse(tx, top, w * r, e, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  return { x: tx, y: top, w: w * r, e };
}

/** @param {Ctx} ctx @param {{ x: number, y: number, w: number, e: number }} on @param {number} t */
function glaze(ctx, on, t) {
  const P = SKY.pancake, line = ctx.lineWidth, w = on.w * RIM, e = on.e * RIM, g = ctx.createLinearGradient(on.x - w, 0, on.x + w, 0);
  const drips = DRIPS.map(([dx, len, k]) => {
    const slant = Math.sqrt(1 - dx * dx), d = k * w * (0.5 + 0.5 * slant);
    return { x: on.x + dx * w, y: on.y + e * slant, d, end: on.y + on.e * slant + t * len };
  });
  g.addColorStop(0, P.glazeLight);
  g.addColorStop(1, P.glaze);
  ctx.beginPath();
  ctx.moveTo(on.x - w, on.y);
  for (const { x, y, d, end } of drips) {
    ctx.quadraticCurveTo(x - d * 1.5, y - d * 0.1, x - d * 0.9, y + d * 0.1);
    ctx.quadraticCurveTo(x - d * 0.5, y + d * 0.2, x - d * 0.45, y + d * 0.9);
    ctx.lineTo(x - d * 0.52, end - d * 0.5);
    ctx.bezierCurveTo(x - d * 0.56, end + d * 0.2, x + d * 0.56, end + d * 0.2, x + d * 0.52, end - d * 0.5);
    ctx.lineTo(x + d * 0.45, y + d * 0.9);
    ctx.quadraticCurveTo(x + d * 0.5, y + d * 0.2, x + d * 0.9, y + d * 0.1);
  }
  BACK.forEach(([x, y], i) => {
    const [nx, ny] = BACK[i + 1] || [-1, 0];
    ctx.quadraticCurveTo(on.x + x * w, on.y + y * e, on.x + ((x + nx) / 2) * w, on.y + ((y + ny) / 2) * e);
  });
  ctx.closePath();
  ctx.lineWidth = line * 2;
  ctx.stroke();
  ctx.lineWidth = line;
  ctx.fillStyle = g;
  ctx.fill();
  ctx.fillStyle = P.glazeShine;
  ctx.beginPath();
  ctx.ellipse(on.x - w * 0.6, on.y - e * 0.12, w * 0.13, e * 0.13, 0, 0, TAU);
  ctx.ellipse(on.x + w * 0.56, on.y + e * 0.3, w * 0.1, e * 0.09, -0.2, 0, TAU);
  for (const { x, d, end } of drips) rr(ctx, x - d * 0.28, end - d * 1.1, d * 0.2, d * 0.9, d * 0.1);
  ctx.fill();
}

/** @param {Ctx} ctx @param {number} x @param {number} y @param {number} s */
function jar(ctx, x, y, s) {
  const P = SKY.pancake, h = s * 0.86, neck = s * 0.4, lip = s * 0.47, line = ctx.lineWidth;
  ctx.fillStyle = SKY.shade;
  ctx.beginPath();
  ctx.ellipse(x + s * 0.12, y + s * 0.02, s * 0.56, s * 0.56 * VIEW, 0, 0, TAU);
  ctx.fill();
  const glass = ctx.createRadialGradient(x - s * 0.2, y - h * 0.55, s * 0.04, x, y - h * 0.4, s * 0.62);
  glass.addColorStop(0, P.jarLight);
  glass.addColorStop(1, P.jar);
  ctx.fillStyle = glass;
  ctx.beginPath();
  ctx.moveTo(x - neck, y - h);
  ctx.bezierCurveTo(x - s * 0.72, y - h * 0.72, x - s * 0.62, y - h * 0.1, x - s * 0.34, y);
  ctx.quadraticCurveTo(x, y + s * 0.34 * VIEW * 2, x + s * 0.34, y);
  ctx.bezierCurveTo(x + s * 0.62, y - h * 0.1, x + s * 0.72, y - h * 0.72, x + neck, y - h);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = P.lid;
  ctx.beginPath();
  ctx.ellipse(x, y - h * 1.12, lip, lip * VIEW, 0, Math.PI, TAU);
  ctx.lineTo(x + lip, y - h * 0.98);
  ctx.ellipse(x, y - h * 0.98, lip, lip * VIEW, 0, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = P.jam;
  ctx.beginPath();
  ctx.ellipse(x, y - h * 1.12, lip * 0.86, lip * 0.86 * VIEW, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = line * 0.7;
  ctx.stroke();
  ctx.lineWidth = line;
  ctx.fillStyle = P.jamShine;
  ctx.beginPath();
  ctx.ellipse(x - lip * 0.3, y - h * 1.13, lip * 0.28, lip * 0.09, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = P.glass;
  ctx.beginPath();
  ctx.ellipse(x - s * 0.33, y - h * 0.5, s * 0.055, s * 0.2, 0.2, 0, TAU);
  ctx.fill();
}

/** @param {Ctx} ctx @param {number} r @param {typeof STACK} S @param {number} dx @param {number} up @param {number} s */
function onStack(ctx, r, { x, y, w }, dx, up, s) {
  const slant = Math.sqrt(1 - dx * dx);
  ctx.save();
  ctx.translate((x + dx * w) * r, (y - up + w * VIEW * slant) * r);
  ctx.scale(slant, 1);
  speaker(ctx, s * r, dx > 0 ? -2.6 : -2);
  ctx.restore();
}

/** @param {Ctx} ctx @param {number} r */
function globe(ctx, r) {
  const P = SKY.pancake;
  ctx.save();
  ctx.translate(GLOBE.x * r, GLOBE.y * r);
  const R = GLOBE.r * r;
  ball(ctx, R, P.baseLight, P.base);
  clipped(ctx, R, () => {
    for (const [x, y, s] of CRATERS) onSphere(ctx, R, x, y, (light) => crater(ctx, s * R, light));
  });
  for (const [x, y, s] of [[-0.74, -0.02, 0.17], [-0.52, 0.34, 0.12]]) onSphere(ctx, R, x, y, (light) => speaker(ctx, s * R, light));
  clipped(ctx, R, () => {
    const shadow = ctx.createRadialGradient(R * 0.8, R * 0.5, R * 0.6, R * 0.8, R * 0.5, R * 1.05);
    shadow.addColorStop(0, SKY.shade);
    shadow.addColorStop(1, SKY.lit);
    ctx.fillStyle = shadow;
    ctx.fillRect(-R, -R, 2 * R, 2 * R);
  });
  tone(ctx, R, 0.8);
  ctx.restore();
}

/** @param {Ctx} ctx @param {number} r */
function moon(ctx, r) {
  const P = SKY.pancake, R = MOON.r * r;
  ctx.save();
  ctx.translate(MOON.x * r, MOON.y * r);
  ball(ctx, R, P.baseLight, P.base);
  for (const [x, y, s] of [[-0.35, -0.2, 0.26], [0.3, 0.4, 0.2], [0.35, -0.45, 0.16]]) onSphere(ctx, R, x, y, (light) => crater(ctx, s * R, light));
  tone(ctx, R);
  ctx.restore();
}

/** @type {Art} */
export function pancake(ctx, r) {
  const P = SKY.pancake;
  globe(ctx, r);
  moon(ctx, r);
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink(r) * 0.8;
  const top = pile(ctx, r, STACK);
  for (const [dx, up, s] of [[-0.6, 0.5, 0.15], [0.62, 0.36, 0.13]]) onStack(ctx, r, STACK, dx, up, s);
  ctx.strokeStyle = INK;
  ctx.lineWidth = ink(r) * 0.8;
  glaze(ctx, top, STACK.t * r);
  jar(ctx, top.x + top.w * 0.02, top.y + top.e * 0.1, r * 0.5);
  ctx.lineWidth = ink(r) * 0.6;
  const small = pile(ctx, r, SNACK);
  ctx.fillStyle = P.butter;
  ctx.beginPath();
  rr(ctx, small.x - small.w * 0.3, small.y - small.e * 0.75, small.w * 0.6, small.e * 0.9, small.e * 0.3);
  ctx.fill();
  ctx.stroke();
}

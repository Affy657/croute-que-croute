import { SKY } from "../../shared/palette.js";
import { wavy } from "../art/kit.js";
import { cluster, gas, pitted, ringed } from "./classic.js";
import { ball, clipped, onSphere, rims, TAU, tone } from "./kit.js";

/** @type {Rings} */
const THIN = [[1.72, 0.05, "ring", 0.9], [1.6, 0.09, "ringLight", 0.95], [1.32, 0.04, "ringDark", 0.9]];
/** @type {Rings} */
const WIDE = [[1.72, 0.13, "ringDark", 0.8], [1.55, 0.17, "ring", 0.95], [1.38, 0.14, "ringLight", 0.9], [1.24, 0.05, "ringDark", 0.8]];

/** @type {Art} */
export function frost(ctx, r) {
  ringed(ctx, r, SKY.frost.light, SKY.frost.dark, SKY.frost, 1.12, null, THIN);
}

/** @type {Art} */
export function honey(ctx, r) {
  ringed(ctx, r, SKY.honey.light, SKY.honey.dark, SKY.honey, -0.14, null, WIDE);
}

/** @type {Art} */
export function coral(ctx, r) {
  gas(ctx, r, SKY.coral, 0.32, [[0.34, 0.27, 0.23], [-0.42, -0.3, 0.09]]);
}

/** @type {Art} */
export function abyss(ctx, r) {
  gas(ctx, r, SKY.abyss, -0.42, [[-0.28, 0.22, 0.2], [0.4, -0.36, 0.08], [0.56, -0.3, 0.05]]);
}

/** @param {Ctx} ctx @param {number} r @param {Pts} points */
function trace(ctx, r, points) {
  ctx.beginPath();
  points.forEach(([x, y], i) => (i ? ctx.lineTo(x * r, y * r) : ctx.moveTo(x * r, y * r)));
}

const CANYON = [[-0.68, -0.44], [-0.5, -0.3], [-0.36, -0.28], [-0.24, -0.1], [-0.06, -0.06], [0.08, 0.12], [0.3, 0.18], [0.44, 0.34], [0.66, 0.44], [0.4, 0.42], [0.22, 0.28], [0.02, 0.24], [-0.12, 0.06], [-0.3, 0.02], [-0.42, -0.16], [-0.56, -0.2]];
/** @type {Art} */
export function mars(ctx, r) {
  const M = SKY.mars;
  pitted(ctx, r, M, [[0.5, -0.36, 0.14], [-0.5, 0.42, 0.15], [0.28, 0.68, 0.09], [0.24, -0.5, 0.06], [-0.24, 0.66, 0.06], [-0.74, 0.12, 0.06], [0.76, -0.02, 0.05]], [[-0.35, -0.1, 0.36], [0.5, 0.05, 0.3], [0.05, 0.55, 0.3]], () => {
    ctx.fillStyle = M.lip;
    ctx.globalAlpha *= 0.5;
    ctx.translate(0, r * 0.025);
    trace(ctx, r, CANYON);
    ctx.fill();
    ctx.translate(0, -r * 0.025);
    ctx.globalAlpha *= 2;
    ctx.fillStyle = M.canyon;
    trace(ctx, r, CANYON);
    ctx.fill();
    for (const [dy, tint] of /** @type {[number, string][]} */ ([[0.035, M.capDark], [0, M.cap]])) {
      ctx.fillStyle = tint;
      wavy(ctx, -r * 0.06, -r * (0.92 - dy), r * 0.52, r * 0.2, 0.07, 7);
      ctx.fill();
    }
  });
}

/** @type {Art} */
export function ash(ctx, r) {
  const A = SKY.ash;
  pitted(ctx, r, A, [[0.22, 0.3, 0.13], [-0.4, -0.32, 0.2], [0.42, -0.42, 0.11], [-0.5, 0.36, 0.1], [0.68, 0.06, 0.07], [-0.06, -0.72, 0.07], [-0.12, 0.74, 0.09], [0.02, -0.16, 0.05], [-0.72, 0.02, 0.05]], [[-0.2, 0.1, 0.38], [0.35, -0.5, 0.26]], null, () => {
    ctx.fillStyle = A.ray;
    onSphere(ctx, r, 0.22, 0.3, () => {
      for (let i = 0; i < 17; i++) {
        const a = (i / 17) * TAU + 0.12 * (i % 3), k = 0.24 + 0.13 * ((i * 5) % 4);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.11) * r * 0.12, Math.sin(a - 0.11) * r * 0.12);
        ctx.lineTo(Math.cos(a) * r * k, Math.sin(a) * r * k);
        ctx.lineTo(Math.cos(a + 0.11) * r * 0.12, Math.sin(a + 0.11) * r * 0.12);
        ctx.fill();
      }
    });
  });
}

const CRACKS = [[0.5, 2.2, 1], [2, 1.9, 1], [-2.25, 1.5, 0.6], [-0.75, 1.36, 0.6], [1.25, 1.3, 0.5], [3.35, 1.24, 0.5], [-1.5, 3, 0.45]];
/** @type {Art} */
export function ice(ctx, r) {
  const I = SKY.ice;
  ctx.lineJoin = "round";
  ball(ctx, r, I.light, I.dark);
  clipped(ctx, r, () => {
    ctx.fillStyle = I.stain;
    for (const [x, y, s] of [[0.3, 0.25, 0.34], [-0.45, 0.2, 0.26], [0.1, -0.5, 0.28], [-0.1, 0.72, 0.24]]) onSphere(ctx, r, x, y, () => {
      wavy(ctx, 0, 0, s * r, s * r * 0.75, 0.16, 5);
      ctx.fill();
    });
    for (const [shift, tint, w] of /** @type {[number, string, number][]} */ ([[0.016, I.crackLight, 0.03], [0, I.crack, 0.032]])) {
      ctx.strokeStyle = tint;
      for (const [a, d, k] of CRACKS) {
        ctx.lineWidth = r * w * k;
        ctx.beginPath();
        for (let i = -10; i <= 10; i++) {
          const R = Math.sqrt(d * d - 1), turn = a + Math.PI + (i / 9) * Math.atan(1 / R), far = R + 0.035 * Math.sin(i * 2.2 + d * 7);
          ctx.lineTo((Math.cos(a) * d + Math.cos(turn) * far + shift) * r, (Math.sin(a) * d + Math.sin(turn) * far + shift) * r);
        }
        ctx.stroke();
      }
    }
  });
  tone(ctx, r, 0.55);
}

const VEINS = [
  [[-1, -0.3], [-0.74, -0.24], [-0.56, -0.36], [-0.34, -0.26], [-0.2, -0.4], [0.06, -0.34], [0.2, -0.5], [0.46, -0.52], [0.6, -0.7], [0.8, -0.72]],
  [[-0.34, -0.26], [-0.36, -0.04], [-0.22, 0.1], [-0.26, 0.34], [-0.46, 0.46], [-0.44, 0.66], [-0.6, 0.84]],
  [[0.06, -0.34], [0.12, -0.12], [0.34, -0.02], [0.38, 0.2], [0.6, 0.3], [0.7, 0.24], [1, 0.32]],
  [[-0.22, 0.1], [0.02, 0.2], [0.14, 0.4], [0.38, 0.2]],
  [[0.14, 0.4], [0.1, 0.62], [0.24, 0.78], [0.2, 1]],
  [[-0.26, 0.34], [-0.72, 0.2], [-1, 0.26]],
  [[-0.2, -0.4], [-0.26, -0.64], [-0.12, -0.8], [-0.16, -1]]
];
/** @type {Art} */
export function ember(ctx, r) {
  const E = SKY.ember;
  ball(ctx, r, E.light, E.dark);
  clipped(ctx, r, () => {
    ctx.fillStyle = E.plate;
    for (const [x, y, s] of [[-0.62, -0.02, 0.24], [0.4, -0.28, 0.24], [0.02, 0.0, 0.16], [0.52, 0.56, 0.26], [-0.12, 0.6, 0.18], [0.12, -0.7, 0.16]]) onSphere(ctx, r, x, y, () => {
      wavy(ctx, 0, 0, s * r, s * r * 0.8, 0.14, 5);
      ctx.fill();
    });
    ctx.lineCap = ctx.lineJoin = "round";
    for (const [tint, w] of /** @type {[string, number][]} */ ([[E.glow, 0.2], [E.glow, 0.12], [E.hot, 0.055], [E.core, 0.022]])) {
      ctx.strokeStyle = tint;
      ctx.lineWidth = r * w;
      for (const vein of VEINS) {
        trace(ctx, r, vein);
        ctx.stroke();
      }
    }
    rims(ctx, r);
  });
  tone(ctx, r, 0.6, false);
}

const LANDS = [
  [[-0.5, -0.36, 0.26], [-0.28, -0.46, 0.2], [-0.62, -0.12, 0.17], [-0.36, -0.2, 0.2], [-0.12, -0.56, 0.11]],
  [[0.36, 0.14, 0.24], [0.56, 0.02, 0.19], [0.3, 0.36, 0.17], [0.38, 0.54, 0.11], [0.68, 0.2, 0.13]],
  [[-0.4, 0.52, 0.15], [-0.24, 0.6, 0.13], [-0.52, 0.42, 0.09]], [[0.4, -0.6, 0.12], [0.52, -0.52, 0.1]], [[0.02, 0.12, 0.05]], [[-0.04, 0.24, 0.035]], [[0.12, 0.82, 0.08]]
];
const CLOUDS = [[-0.66, 0.1, 0.5, 0.09], [-0.42, 0.04, 0.3, 0.08], [0.24, -0.36, 0.56, 0.1], [0.42, -0.29, 0.34, 0.07], [0.1, 0.4, 0.46, 0.09], [-0.1, 0.47, 0.24, 0.06], [-0.3, -0.78, 0.4, 0.07], [0.6, 0.52, 0.34, 0.07]];
/** @type {Art} */
export function ocean(ctx, r) {
  const O = SKY.ocean, alpha = ctx.globalAlpha;
  ball(ctx, r, O.light, O.dark);
  clipped(ctx, r, () => {
    for (const [grow, dy, tint, a] of /** @type {[number, number, string, number][]} */ ([[0.045, 0.01, O.shore, 0.5], [0, 0.015, O.landDark, 1], [-0.012, -0.012, O.land, 1]])) {
      ctx.fillStyle = tint;
      ctx.globalAlpha = alpha * a;
      ctx.beginPath();
      for (const land of LANDS) for (const [x, y, s] of land) {
        const flat = Math.sqrt(1 - x * x - y * y), R = Math.max(0.01, s + grow) * r, turn = Math.atan2(y, x);
        ctx.moveTo(x * r + Math.cos(turn) * R * flat, (y + dy) * r + Math.sin(turn) * R * flat);
        ctx.ellipse(x * r, (y + dy) * r, R * flat, R, turn, 0, TAU);
      }
      ctx.fill();
    }
    ctx.fillStyle = O.cloud;
    ctx.globalAlpha = alpha * 0.62;
    ctx.beginPath();
    for (const [x, y, w, h] of CLOUDS) {
      ctx.moveTo((x + w / 2) * r, (y + 0.1 * (1 - x * x)) * r);
      ctx.ellipse(x * r, (y + 0.1 * (1 - x * x)) * r, (w / 2) * r, (h / 2) * r, -0.16 * x, 0, TAU);
    }
    ctx.fill();
  });
  tone(ctx, r, 0.75);
}

/** @type {Art} */
export function trio(ctx, r) {
  cluster(ctx, r, [SKY.rose, SKY.aqua, SKY.amber], [[0, 0, 1], [-2.3, 1.5, 0.62], [1.5, 2.2, 0.42]]);
}

/** @type {Art} */
export function pair(ctx, r) {
  cluster(ctx, r, [SKY.lilac, SKY.amber], [[-0.35, -0.2, 1], [1.2, 0.95, 0.42]]);
}

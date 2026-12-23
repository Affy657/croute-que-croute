import { PALETTE, SKY } from "../../shared/palette.js";
import { wavy } from "../art/kit.js";
import { ball, clipped, disc, onSphere, outline, rims, TAU, tone } from "./kit.js";

/** @type {Rings} */
const RINGS = [[1.72, 0.05, "ring", 0.75], [1.57, 0.15, "ringLight", 0.9], [1.44, 0.07, "ring", 0.9], [1.3, 0.1, "ringDark", 0.7]];
const RING_FLAT = 0.26, WAVES = 24;
/** @type {[number, number, number, number][]} */
const BANDS = [[-0.86, 0.2, 1, 0.5], [-0.56, 0.17, 0, 1.9], [-0.3, 0.13, 3, 4.2], [-0.12, 0.2, 2, 2.6], [0.16, 0.1, 4, 0.4], [0.3, 0.2, 1, 5.1], [0.58, 0.13, 0, 3.3], [0.76, 0.24, 3, 1.2]];

/** @param {Ctx} ctx @param {number} r @param {RingPal} P @param {number} from @param {Rings} rings */
function halfRing(ctx, r, P, from, rings) {
  const alpha = ctx.globalAlpha;
  ctx.save();
  ctx.lineCap = "butt";
  for (const [k, w, tint, a] of rings) {
    ctx.strokeStyle = P[tint];
    ctx.globalAlpha = alpha * a;
    ctx.lineWidth = r * w * 0.55;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * k, r * k * RING_FLAT, 0, from, from + Math.PI);
    ctx.stroke();
  }
  if (from) {
    const g = ctx.createLinearGradient(r * 0.9, 0, r * 1.55, 0);
    g.addColorStop(0, PALETTE.void);
    g.addColorStop(1, SKY.lit);
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = g;
    for (const [k, w] of rings) {
      ctx.lineWidth = r * w * 0.6;
      ctx.beginPath();
      ctx.moveTo(r * 0.7, -r * RING_FLAT * Math.sqrt(k * k - 0.49));
      for (let x = 0.7; x <= k; x += 0.05) ctx.lineTo(x * r, -r * RING_FLAT * Math.sqrt(k * k - x * x));
      ctx.stroke();
    }
  }
  ctx.restore();
}

/** @param {Ctx} ctx @param {number} r @param {number} y @param {number} h @param {number} seed */
function band(ctx, r, y, h, seed) {
  /** @param {number} i @param {number} edge */
  const at = (i, edge) => {
    const x = (i / WAVES) * 2 - 1, sag = 0.13 * (1 - x * x);
    return [x * r, (y + edge * h + sag + 0.016 * Math.sin(x * 9 + seed + edge * 2) + 0.011 * Math.sin(x * 21 + seed * 3 - edge)) * r];
  };
  ctx.beginPath();
  for (let i = 0; i <= WAVES; i++) ctx.lineTo(at(i, 0)[0], at(i, 0)[1]);
  for (let i = WAVES; i >= 0; i--) ctx.lineTo(at(i, 1)[0], at(i, 1)[1]);
  ctx.closePath();
  ctx.fill();
}

/** @param {Ctx} ctx @param {number} r @param {string} light @param {string} dark */
function swirl(ctx, r, light, dark) {
  onSphere(ctx, r, 0.34, -0.3, () => {
    for (const [k, color] of /** @type {[number, string][]} */ ([[1, dark], [0.74, light], [0.44, dark], [0.24, light]])) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 0.13 * k, r * 0.2 * k, 0, 0, TAU);
      ctx.fill();
    }
  });
}

/** @param {Ctx} ctx @param {number} r @param {string[]} tints @param {string[] | null} [storm] */
function banded(ctx, r, tints, storm) {
  ctx.save();
  ctx.globalAlpha *= 0.62;
  for (const [y, h, color, seed] of BANDS) {
    ctx.fillStyle = tints[color];
    band(ctx, r, y, h, seed);
  }
  if (storm) swirl(ctx, r, storm[0], storm[1]);
  ctx.restore();
}

/** @param {Ctx} ctx @param {number} r @param {{ light: string, dark: string, bands: string[], storm: string, stormDark: string }} P @param {number} tilt @param {Pts} storms */
export function gas(ctx, r, P, tilt, storms) {
  ctx.save();
  ctx.rotate(tilt);
  ball(ctx, r, P.light, P.dark);
  clipped(ctx, r, () => {
    banded(ctx, r, P.bands);
    for (const [x, y, s] of storms) for (const [k, tint] of /** @type {[number, string][]} */ ([[1.3, P.bands[0]], [1, P.stormDark], [0.62, P.storm]])) {
      ctx.fillStyle = tint;
      ctx.beginPath();
      ctx.ellipse((x - (1 - k) * s * 0.3) * r, (y - (1 - k) * s * 0.12) * r, s * k * r, s * k * 0.52 * r, 0.08, 0, TAU);
      ctx.fill();
    }
  });
  ctx.restore();
  tone(ctx, r, 0.7);
}

/** @param {Ctx} ctx @param {number} r @param {string} light @param {string} dark @param {RingPal & { bands: string[] }} P @param {number} tilt @param {string[] | null} [storm] @param {Rings} [rings] */
export function ringed(ctx, r, light, dark, P, tilt, storm, rings = RINGS) {
  ctx.rotate(tilt);
  halfRing(ctx, r, P, Math.PI, rings);
  ball(ctx, r, light, dark);
  clipped(ctx, r, () => {
    banded(ctx, r, P.bands, storm);
    ctx.strokeStyle = SKY.shade;
    ctx.lineWidth = r * 0.13;
    ctx.beginPath();
    ctx.ellipse(0, -r * 0.1, r * 1.45, r * 1.45 * RING_FLAT, 0, 0, Math.PI);
    ctx.globalAlpha *= 0.55;
    ctx.stroke();
  });
  ctx.save();
  ctx.rotate(-tilt);
  tone(ctx, r, 0.7);
  ctx.restore();
  halfRing(ctx, r, P, 0, rings);
}

/** @type {Art} */
export function purple(ctx, r) {
  const V = SKY.violet;
  ringed(ctx, r, PALETTE.planet, PALETTE["planet-shade"], V, -0.35, [V.storm, V.stormDark]);
}

/** @type {Art} */
export function green(ctx, r) {
  const G = SKY.green;
  ringed(ctx, r, G.light, G.dark, G, 0.3);
}

/** @param {Ctx} ctx @param {number} s @param {number} light @param {{ crater: string, floor: string, lip: string }} P */
function crater(ctx, s, light, P) {
  const x = Math.cos(light) * s, y = Math.sin(light) * s;
  ctx.fillStyle = P.lip;
  ctx.globalAlpha *= 0.55;
  disc(ctx, -x * 0.13, -y * 0.13, s * 1.04);
  ctx.globalAlpha /= 0.55;
  ctx.fillStyle = P.crater;
  disc(ctx, 0, 0, s);
  ctx.fillStyle = P.floor;
  disc(ctx, -x * 0.22, -y * 0.22, s * 0.76);
}

/** @param {Ctx} ctx @param {number} r @param {Sky["moons"]} C @param {Pts} pits @param {Pts} seas @param {Fn | null} [over] @param {Fn} [under] */
export function pitted(ctx, r, C, pits, seas, over, under) {
  ball(ctx, r, C.light, C.dark);
  clipped(ctx, r, () => {
    ctx.fillStyle = C.sea;
    for (const [x, y, s] of seas) onSphere(ctx, r, x, y, () => {
      wavy(ctx, 0, 0, s * r, s * r * 0.8, 0.14, 5);
      ctx.fill();
    });
    if (under) under();
    for (const [x, y, s] of pits) onSphere(ctx, r, x, y, (light) => crater(ctx, s * r, light, C));
    if (over) over();
    rims(ctx, r);
  });
  outline(ctx, r);
}

const MOONS = [
  { at: [0, 0, 1], pits: [[0.3, 0.25, 0.22], [-0.35, -0.1, 0.15], [0.05, -0.5, 0.12], [-0.5, 0.5, 0.08], [0.62, -0.3, 0.07], [-0.08, 0.68, 0.1], [0.02, 0.1, 0.05], [-0.72, 0.1, 0.05]], seas: [[-0.1, 0.35, 0.34], [0.45, -0.45, 0.24]] },
  { at: [2.4, 1.3, 0.6], pits: [[-0.15, -0.25, 0.24], [0.4, 0.3, 0.16], [-0.45, 0.4, 0.11], [0.35, -0.55, 0.09]], seas: [[0.1, 0.2, 0.4]] },
  { at: [-1.3, 2.3, 0.45], pits: [[0.25, 0.05, 0.28], [-0.4, -0.3, 0.14], [-0.25, 0.5, 0.12]], seas: [[-0.3, 0.1, 0.35]] }
];
/** @param {Ctx} ctx @param {number} r @param {Sky["moons"][]} tints @param {Pts} [spots] */
export function cluster(ctx, r, tints, spots = MOONS.map((m) => m.at)) {
  spots.forEach(([x, y, s], i) => {
    ctx.save();
    ctx.translate(x * r, y * r);
    pitted(ctx, s * r, tints[i], MOONS[i].pits, MOONS[i].seas);
    ctx.restore();
  });
}

/** @type {Art} */
export function moons(ctx, r) {
  cluster(ctx, r, [SKY.moons, SKY.moons, SKY.moons]);
}

/** @type {Art} */
export function rock(ctx, r) {
  pitted(ctx, r, SKY.rock, [[0.3, 0.2, 0.25], [-0.35, 0.35, 0.18], [-0.1, -0.45, 0.14], [0.55, -0.4, 0.09], [-0.65, -0.15, 0.08], [0.1, 0.7, 0.09], [-0.32, -0.12, 0.05], [0.02, 0.52, 0.045], [0.72, 0.12, 0.06], [-0.42, -0.62, 0.06], [0.3, -0.7, 0.05]], [[-0.3, 0.1, 0.42], [0.45, -0.15, 0.3], [0.2, 0.7, 0.26]]);
}

import { SKY } from "../../shared/palette.js";
import { TAU } from "../art/kit.js";

const LONG = 192, SHORT = 96, CELL = 48, WARP = 1.3, SEED = 41, LEAN = 0.35, OCTAVES = 5;
const EDGE = 0.4, SOFT = 0.42, DUST = 1 / 260, DUST_FREE = 0.12, DUST_EDGE = 3;

/** @param {number} x @param {number} y @param {number} z */
function hash(x, y, z = SEED) {
  let n = Math.imul(x + z * 131, 374761393) + Math.imul(y + z, 668265263);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}

const SIDE = 64, GRID = Float32Array.from({ length: SIDE * SIDE }, (_, i) => hash(i % SIDE, Math.floor(i / SIDE)));
/** @type {Float32Array[]} */
let leans = [];

/** @param {number} x @param {number} y @param {number} loop */
function noise(x, y, loop) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const x0 = xi & (SIDE - 1), x1 = (xi + 1) & (SIDE - 1), y0 = (((yi % loop) + loop) % loop) * SIDE, y1 = (((yi + 1) % loop + loop) % loop) * SIDE;
  const a = GRID[y0 + x0], b = GRID[y0 + x1], c = GRID[y1 + x0], d = GRID[y1 + x1];
  return a + (b - a) * u + (c - a + (a - b - c + d) * u) * v;
}

/** @param {number} x @param {number} y @param {number} rows @param {number} octaves @param {number} row */
function cloud(x, y, rows, octaves, row) {
  let sum = 0, amp = 0.5, k = 1;
  for (let i = 0; i < octaves; i++) {
    sum += amp * noise((x + leans[i][row]) * k + i * 17.3, y * k + i * 0.37, rows * k);
    amp /= 2;
    k *= 2;
  }
  return sum / (1 - amp * 2);
}

/** @param {number} v */
const smooth = (v) => {
  const t = Math.max(0, Math.min(1, v));
  return t * t * (3 - 2 * t);
};

/** @param {string} c */
const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));

/** @param {boolean} wide */
function haze(wide) {
  const cv = document.createElement("canvas"), g = /** @type {Ctx} */ (cv.getContext("2d"));
  const w = cv.width = wide ? LONG : SHORT, h = cv.height = wide ? SHORT : LONG, rows = h / CELL;
  const img = g.createImageData(w, h), depth = new Float32Array(w * h), B = SKY.backdrop;
  const night = rgb(B.night), glow = rgb(B.glow), cold = rgb(B.cold);
  leans = Array.from({ length: OCTAVES }, (_, i) => Float32Array.from({ length: h }, (_, j) => LEAN * Math.sin((j / h) * TAU + i * 2)));
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = i / CELL, y = j / CELL, wx = cloud(x + 9, y, rows, 3, j) - 0.5, wy = cloud(x + 31, y, rows, 3, j) - 0.5;
    const lane = smooth((cloud(x - wy + 57, y + wx, rows, 4, j) - 0.46) * 2.6), at = j * w + i;
    const k = smooth((cloud(x + wx * WARP, y + wy * WARP, rows, OCTAVES, j) - EDGE) / SOFT) * (1 - 0.75 * lane), tint = smooth(wx * 3 + 0.5);
    depth[at] = k;
    for (let c = 0; c < 3; c++) img.data[at * 4 + c] = night[c] + (glow[c] + (cold[c] - glow[c]) * tint - night[c]) * k + hash(i, j, c + 1) - 0.5;
    img.data[at * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return { cv, depth, wide };
}

/** @type {ReturnType<typeof haze> | null} */
let last = null;

/** @param {HTMLCanvasElement} cv @param {number} width @param {number} height @param {number} dpr */
export function paintBackdrop(cv, width, height, dpr) {
  const g = /** @type {Ctx} */ (cv.getContext("2d", { alpha: false })), B = SKY.backdrop, wide = width > height;
  cv.width = width;
  cv.height = height;
  if (!last || last.wide !== wide) last = haze(wide);
  const { cv: soft, depth } = last;
  g.imageSmoothingQuality = "high";
  g.drawImage(soft, 0, 0, width, height);
  const n = Math.round((width * height * DUST) / (dpr * dpr));
  for (let i = 0; i < n; i++) {
    const x = hash(i, 1), y = hash(i, 2), near = depth[Math.floor(y * soft.height) * soft.width + Math.floor(x * soft.width)];
    if (hash(i, 3) > DUST_FREE + near) continue;
    const light = hash(i, 4) ** 3, size = (0.5 + 0.7 * light) * dpr;
    g.globalAlpha = 0.16 + 0.5 * light;
    g.fillStyle = B.dust[Math.floor(hash(i, 5) * B.dust.length)];
    g.fillRect(x * width, Math.min(height - DUST_EDGE, y * height), size, size);
  }
  g.globalAlpha = 1;
}

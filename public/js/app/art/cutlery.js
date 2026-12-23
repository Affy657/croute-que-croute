import { PALETTE, SPREADS } from "../../shared/palette.js";
import { dots, own, rr } from "./kit.js";

/** @param {Ctx} ctx @param {number} x @param {number} w @param {number} half @param {number[]} rivets @param {Pal} C */
function grip(ctx, x, w, half, rivets, C) {
  ctx.fillStyle = C.handle;
  ctx.beginPath();
  rr(ctx, x, -half, w, half * 2, half * 0.9);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C["handle-light"];
  ctx.beginPath();
  rr(ctx, x + 3, -half + 1.5, w - 6, half * 0.5, half * 0.25);
  ctx.fill();
  dots(ctx, C["steel-mid"], rivets.map((r) => [r, 0.6, 1.4]));
}

/** @type {ShotDraw} */
function knife(ctx, o, C) {
  const L = o.len, hx = -L / 2, bx = hx + 22;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = C.void;
  grip(ctx, hx, 23, 4.5, [hx + 7, hx + 15], C);
  ctx.fillStyle = C.steel;
  ctx.beginPath();
  ctx.moveTo(bx, -5);
  ctx.lineTo(L / 2 - 9, -5);
  ctx.quadraticCurveTo(L / 2 + 2, -4, L / 2, 1.5);
  ctx.quadraticCurveTo(L / 2 - 16, 6, bx, 5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C["steel-light"];
  ctx.beginPath();
  ctx.moveTo(bx + 5, -4);
  ctx.lineTo(L / 2 - 9, -4);
  ctx.quadraticCurveTo(L / 2 - 3, -3.4, L / 2 - 1.6, -0.6);
  ctx.quadraticCurveTo(L / 2 - 12, -1.6, bx + 5, -1.2);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C["steel-mid"];
  ctx.beginPath();
  ctx.moveTo(bx + 5, 4);
  ctx.quadraticCurveTo(L / 2 - 16, 4.8, L / 2 - 1.5, 1.6);
  ctx.quadraticCurveTo(L / 2 - 16, 3.2, bx + 5, 2.4);
  ctx.closePath();
  ctx.fill();
  ctx.fillRect(bx + 1, -4, 2.6, 8);
  spreadOn(ctx, L / 2 - 15, 1.5, o.spread);
}

/** @type {Record<string, (ctx: Ctx, x: number, y: number) => void>} */
const SMEARS = {
  toothpaste(ctx, x, y) {
    ctx.fillStyle = "#e8303a";
    ctx.fillRect(x - 6, y - 1.6, 12, 0.9);
    ctx.fillStyle = "#2a8de0";
    ctx.fillRect(x - 6, y + 0.7, 12, 0.9);
  },
  egg(ctx, x, y) {
    ctx.fillStyle = "#ffb81c";
    ctx.beginPath();
    ctx.arc(x + 1, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
  },
  sardine(ctx, x, y) {
    ctx.fillStyle = "#5f7590";
    ctx.beginPath();
    ctx.moveTo(x + 6, y);
    ctx.lineTo(x + 10, y - 2.6);
    ctx.lineTo(x + 10, y + 2.6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = PALETTE.void;
    ctx.beginPath();
    ctx.arc(x - 4.5, y - 0.6, 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
};

/** @param {Ctx} ctx @param {number} x @param {number} y @param {string | null} kind */
function spreadOn(ctx, x, y, kind) {
  const spread = SPREADS[kind || "butter"];
  ctx.fillStyle = spread.color;
  ctx.beginPath();
  ctx.ellipse(x, y, 7, 2.6, 0.05, 0, Math.PI * 2);
  ctx.fill();
  if (!kind) return;
  if (own(SMEARS, kind)) {
    SMEARS[kind](ctx, x, y);
    return;
  }
  ctx.fillStyle = spread.shine;
  ctx.beginPath();
  ctx.ellipse(x - 2, y - 0.8, 3, 0.9, 0.05, 0, Math.PI * 2);
  ctx.fill();
  if (spread.bits) {
    for (const [dx, dy] of [[-4, 1], [1.5, 1.2], [4.5, 0.2]]) {
      ctx.beginPath();
      ctx.arc(x + dx, y + dy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  if (spread.drip) {
    ctx.fillStyle = spread.color;
    ctx.beginPath();
    ctx.ellipse(x + 2, y + 4, 1.5, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** @type {ShotDraw} */
function fork(ctx, o, C) {
  const L = o.len, hx = -L / 2, nx = hx + 28, tx = L / 2 - 17, tines = [-6, -2, 2, 6];
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  for (const [width, color, end] of /** @type {[number, string, number][]} */ ([[4.4, C.void, L / 2 - 0.4], [2.4, C.steel, L / 2 - 1]])) {
    ctx.lineWidth = width;
    ctx.strokeStyle = color;
    ctx.beginPath();
    for (const y of tines) {
      ctx.moveTo(tx - 2, y);
      ctx.lineTo(end, y);
    }
    ctx.stroke();
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.void;
  ctx.fillStyle = C.steel;
  ctx.beginPath();
  ctx.moveTo(hx + 3.5, -3.8);
  ctx.quadraticCurveTo(hx + 16, -1.9, nx, -1.9);
  ctx.bezierCurveTo(nx + 6, -2, nx + 3, -7.5, tx, -7.4);
  ctx.lineTo(tx, 7.4);
  ctx.bezierCurveTo(nx + 3, 7.5, nx + 6, 2, nx, 1.9);
  ctx.quadraticCurveTo(hx + 16, 1.9, hx + 3.5, 3.8);
  ctx.quadraticCurveTo(hx, 3.6, hx, 0);
  ctx.quadraticCurveTo(hx, -3.6, hx + 3.5, -3.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C.steel;
  for (const y of tines) ctx.fillRect(tx - 1.5, y - 1.2, 4, 2.4);
  ctx.strokeStyle = C["steel-light"];
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.moveTo(hx + 3.5, -1.7);
  ctx.quadraticCurveTo(hx + 16, -0.5, nx + 1, -0.5);
  ctx.moveTo(nx + 7.5, -3.6);
  ctx.quadraticCurveTo(nx + 9, -5.6, tx + 1, -5.7);
  ctx.stroke();
  ctx.strokeStyle = C["steel-mid"];
  ctx.beginPath();
  ctx.moveTo(nx + 7.5, 4);
  ctx.quadraticCurveTo(nx + 9, 5.9, tx + 1, 6);
  ctx.stroke();
}

/** @type {ShotDraw} */
function rolling(ctx, o, C) {
  const L = o.len, r = o.rad, body = L - 26, half = body / 2;
  ctx.lineWidth = 2;
  ctx.lineJoin = "round";
  ctx.strokeStyle = C.void;
  for (const side of [-1, 1]) {
    ctx.fillStyle = C["wood-dark"];
    ctx.beginPath();
    rr(ctx, side < 0 ? -L / 2 : L / 2 - 15, -4, 15, 8, 3.8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = C.wood;
    ctx.beginPath();
    rr(ctx, side < 0 ? -L / 2 + 2 : L / 2 - 11, -2.7, 9, 2, 1);
    ctx.fill();
  }
  ctx.fillStyle = C.wood;
  ctx.beginPath();
  rr(ctx, -half, -r, body, 2 * r, 5);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C["wood-dark"];
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  rr(ctx, -half + 1.2, r * 0.42, body - 2.4, r * 0.5, 3.5);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = C["wood-dark"];
  ctx.lineWidth = 1.1;
  const roll = (((o.x + o.y) * 0.08) % 1 + 1) % 1;
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const y = -Math.cos(((i + roll) / 4) * Math.PI) * (r - 2.2), inset = 5 + (i % 2) * 6;
    ctx.moveTo(-half + inset, y);
    ctx.lineTo(half - 16 + inset, y);
  }
  ctx.stroke();
  ctx.fillStyle = C["wood-light"];
  ctx.beginPath();
  rr(ctx, -half + 4, -r * 0.72, body - 8, r * 0.3, r * 0.15);
  ctx.fill();
}

/** @type {ShotDraw} */
function whisk(ctx, o, C) {
  const L = o.len, hx = -L / 2, head = L - 26, neck = hx + 25, tip = L / 2;
  /** @param {number} h */
  const wire = (h) => {
    ctx.moveTo(neck, 0);
    ctx.bezierCurveTo(neck + head * 0.3, -h * 1.35, tip, -h * 1.35, tip, 0);
    ctx.bezierCurveTo(tip, h * 1.35, neck + head * 0.3, h * 1.35, neck, 0);
  };
  ctx.lineJoin = "round";
  ctx.beginPath();
  wire(8.9);
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = C.void;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = C.void;
  ctx.lineWidth = 3.8;
  ctx.stroke();
  ctx.strokeStyle = C["steel-mid"];
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  wire(2.6);
  ctx.stroke();
  ctx.strokeStyle = C.steel;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  wire(5.8);
  ctx.stroke();
  ctx.strokeStyle = C["steel-light"];
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  wire(8.9);
  ctx.stroke();
  ctx.strokeStyle = C.void;
  ctx.lineWidth = 2;
  grip(ctx, hx, 22, 4, [], C);
  ctx.fillStyle = C.steel;
  ctx.beginPath();
  rr(ctx, hx + 20, -3.8, 7.5, 7.6, 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C["steel-light"];
  ctx.fillRect(hx + 21.4, -2.6, 4.7, 1.7);
}

/** @type {ShotDraw} */
function cleaver(ctx, o, C) {
  const L = o.len, hx = -L / 2, bx = hx + 18, tip = L / 2;
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.void;
  grip(ctx, hx, 21, 3.7, [hx + 6, hx + 12], C);
  ctx.fillStyle = C.steel;
  ctx.beginPath();
  rr(ctx, bx, -12, tip - bx, 24, 3);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C["steel-mid"];
  ctx.fillRect(bx + 1.2, -9, 2.6, 18);
  ctx.fillStyle = C["steel-light"];
  ctx.beginPath();
  ctx.moveTo(bx + 16, -10.8);
  ctx.lineTo(bx + 22, -10.8);
  ctx.lineTo(bx + 14, 10.8);
  ctx.lineTo(bx + 8, 10.8);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = C["steel-mid"];
  ctx.fillRect(tip - 7.4, -10.8, 1.2, 21.6);
  ctx.fillStyle = C["steel-light"];
  ctx.beginPath();
  rr(ctx, tip - 6.2, -10.8, 5, 21.6, 2);
  ctx.fill();
  dots(ctx, C["steel-dark"], [[bx + 8, -6.2, 3.3]]);
  dots(ctx, C.void, [[bx + 8, -6.2, 2.5]]);
}

/** @type {ShotDraw} */
function bread(ctx, o, C) {
  const L = o.len, hx = -L / 2, bx = hx + 24, tip = L / 2;
  ctx.lineJoin = "round";
  ctx.lineWidth = 2;
  ctx.strokeStyle = C.void;
  grip(ctx, hx, 25, 4.5, [hx + 6, hx + 12.5, hx + 19], C);
  ctx.fillStyle = C.steel;
  ctx.beginPath();
  ctx.moveTo(bx, -4.5);
  ctx.lineTo(tip - 5, -4.5);
  ctx.quadraticCurveTo(tip + 1, -4, tip, 2);
  let x = tip - 3;
  ctx.lineTo(x, 4.5);
  while (x - 4 > bx) {
    ctx.lineTo(x - 2, 2.4);
    ctx.lineTo(x - 4, 4.5);
    x -= 4;
  }
  ctx.lineTo(bx, 4.5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = C["steel-light"];
  ctx.beginPath();
  rr(ctx, bx + 5, -3.5, tip - bx - 10, 2.4, 1.2);
  ctx.fill();
  ctx.fillStyle = C["steel-mid"];
  ctx.fillRect(bx + 5, 0.9, tip - bx - 8, 1);
  ctx.fillRect(bx + 1, -3.5, 2.6, 7);
}

/** @type {Record<string, ShotDraw>} */
export const PROJECTILE_SPRITES = { knife, fork, rolling, whisk, cleaver, bread };

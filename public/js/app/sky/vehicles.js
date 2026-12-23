import { PALETTE } from "../../shared/palette.js";
import { rr } from "../art/kit.js";
import { disc, INK, layer, TAU } from "./kit.js";

/** @type {Art} */
function car(ctx, s) {
  const line = Math.max(1, s * 0.022), suit = "#f1f3f7";
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.fillStyle = suit;
  ctx.beginPath();
  rr(ctx, -s * 0.13, -s * 0.3, s * 0.15, s * 0.22, s * 0.05);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(-s * 0.06, -s * 0.36, s * 0.075, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#1f2340";
  ctx.beginPath();
  ctx.ellipse(-s * 0.025, -s * 0.36, s * 0.042, s * 0.04, 0, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "rgba(255, 220, 140, 0.8)";
  disc(ctx, -s * 0.012, -s * 0.375, s * 0.012);
  ctx.beginPath();
  ctx.moveTo(-s * 0.04, -s * 0.25);
  ctx.lineTo(s * 0.09, -s * 0.15);
  ctx.lineWidth = s * 0.055 + line * 2;
  ctx.stroke();
  ctx.strokeStyle = suit;
  ctx.lineWidth = s * 0.055;
  ctx.stroke();
  ctx.fillStyle = "rgba(190, 230, 255, 0.5)";
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.beginPath();
  ctx.moveTo(s * 0.2, -s * 0.09);
  ctx.quadraticCurveTo(s * 0.12, -s * 0.2, s * 0.06, -s * 0.25);
  ctx.lineTo(s * 0.04, -s * 0.24);
  ctx.quadraticCurveTo(s * 0.06, -s * 0.16, s * 0.08, -s * 0.09);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  const g = ctx.createLinearGradient(0, -s * 0.15, 0, s * 0.1);
  g.addColorStop(0, "#ff6a63");
  g.addColorStop(0.45, "#e0202c");
  g.addColorStop(1, "#7c0d18");
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-s * 0.5, -s * 0.02);
  ctx.bezierCurveTo(-s * 0.51, -s * 0.11, -s * 0.44, -s * 0.15, -s * 0.34, -s * 0.145);
  ctx.bezierCurveTo(-s * 0.24, -s * 0.14, -s * 0.2, -s * 0.1, -s * 0.12, -s * 0.085);
  ctx.quadraticCurveTo(0, -s * 0.07, s * 0.1, -s * 0.09);
  ctx.bezierCurveTo(s * 0.2, -s * 0.13, s * 0.42, -s * 0.12, s * 0.5, -s * 0.03);
  ctx.quadraticCurveTo(s * 0.55, s * 0.04, s * 0.48, s * 0.09);
  ctx.lineTo(-s * 0.46, s * 0.09);
  ctx.quadraticCurveTo(-s * 0.52, s * 0.07, -s * 0.5, -s * 0.02);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
  ctx.beginPath();
  ctx.moveTo(-s * 0.45, -s * 0.09);
  ctx.quadraticCurveTo(-s * 0.36, -s * 0.13, -s * 0.24, -s * 0.095);
  ctx.moveTo(s * 0.14, -s * 0.075);
  ctx.quadraticCurveTo(s * 0.3, -s * 0.105, s * 0.42, -s * 0.06);
  ctx.stroke();
  ctx.strokeStyle = "rgba(60, 5, 14, 0.7)";
  ctx.beginPath();
  ctx.moveTo(s * 0.09, -s * 0.06);
  ctx.quadraticCurveTo(s * 0.12, s * 0.02, s * 0.08, s * 0.06);
  ctx.lineTo(-s * 0.14, s * 0.06);
  ctx.quadraticCurveTo(-s * 0.17, 0, -s * 0.15, -s * 0.06);
  ctx.moveTo(-s * 0.1, -s * 0.015);
  ctx.lineTo(-s * 0.05, -s * 0.015);
  ctx.stroke();
  ctx.fillStyle = "#fff3c4";
  ctx.beginPath();
  ctx.ellipse(s * 0.47, -s * 0.02, s * 0.022, s * 0.034, -0.6, 0, TAU);
  ctx.fill();
  ctx.fillStyle = "#ffb04a";
  ctx.beginPath();
  ctx.ellipse(-s * 0.49, -s * 0.01, s * 0.012, s * 0.03, 0, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = INK;
  for (const x of [-0.31, 0.32]) {
    ctx.fillStyle = "#17131f";
    ctx.beginPath();
    ctx.arc(x * s, s * 0.08, s * 0.1, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#cfd4de";
    disc(ctx, x * s, s * 0.08, s * 0.062);
    ctx.fillStyle = "#4b4f60";
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU + 0.3;
      disc(ctx, x * s + Math.cos(a) * s * 0.038, s * 0.08 + Math.sin(a) * s * 0.038, s * 0.013);
    }
    disc(ctx, x * s, s * 0.08, s * 0.012);
  }
}

/** @type {Art} */
export const roadster = (ctx, s) => layer(ctx, "roadster", s, 0.6, car);

const LIGHTS = ["#ffd84a", "#ff6bb5", "#6be8ff"];

/** @param {Ctx} ctx @param {number} s @param {boolean} [front] */
function collar(ctx, s, front = false) {
  ctx.beginPath();
  ctx.ellipse(0, -s * 0.065, s * 0.27, s * 0.06, 0, 0, front ? Math.PI : TAU);
}

/** @type {Art} */
function hull(ctx, s) {
  const line = Math.max(1, s * 0.022), belly = ctx.createLinearGradient(-s * 0.3, 0, s * 0.3, 0), deck = ctx.createLinearGradient(-s * 0.5, -s * 0.1, s * 0.5, s * 0.1);
  belly.addColorStop(0, "#8f95a6");
  belly.addColorStop(0.35, "#6a7082");
  belly.addColorStop(1, "#3d4152");
  deck.addColorStop(0, "#f4f6fa");
  deck.addColorStop(0.45, "#b9bfcc");
  deck.addColorStop(1, "#767c8e");
  ctx.lineJoin = "round";
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.fillStyle = "#6be8ff";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.215, s * 0.13, s * 0.032, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = belly;
  ctx.beginPath();
  ctx.moveTo(-s * 0.44, s * 0.04);
  ctx.quadraticCurveTo(-s * 0.34, s * 0.17, -s * 0.16, s * 0.21);
  ctx.quadraticCurveTo(0, s * 0.245, s * 0.16, s * 0.21);
  ctx.quadraticCurveTo(s * 0.34, s * 0.17, s * 0.44, s * 0.04);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#5a6072";
  ctx.beginPath();
  ctx.ellipse(0, s * 0.035, s * 0.5, s * 0.125, 0, 0, TAU);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = deck;
  ctx.beginPath();
  ctx.ellipse(0, 0, s * 0.5, s * 0.12, 0, 0, TAU);
  ctx.fill();
  ctx.lineWidth = line * 0.6;
  ctx.stroke();
  ctx.lineWidth = line;
  ctx.fillStyle = "#2c3146";
  collar(ctx, s);
  ctx.fill();
  ctx.stroke();
}

/** @type {Art} */
function dome(ctx, s) {
  const line = Math.max(1, s * 0.022), glass = ctx.createLinearGradient(-s * 0.25, -s * 0.5, s * 0.2, 0);
  const shape = () => {
    ctx.beginPath();
    ctx.moveTo(-s * 0.25, -s * 0.07);
    ctx.bezierCurveTo(-s * 0.28, -s * 0.36, -s * 0.17, -s * 0.53, 0, -s * 0.53);
    ctx.bezierCurveTo(s * 0.17, -s * 0.53, s * 0.28, -s * 0.36, s * 0.25, -s * 0.07);
    ctx.ellipse(0, -s * 0.07, s * 0.25, s * 0.052, 0, 0, Math.PI);
    ctx.closePath();
  };
  glass.addColorStop(0, "rgba(220, 245, 255, 0.42)");
  glass.addColorStop(0.5, "rgba(170, 225, 255, 0.14)");
  glass.addColorStop(1, "rgba(150, 200, 255, 0.3)");
  ctx.lineCap = "round";
  shape();
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = INK;
  ctx.lineWidth = line * 2;
  ctx.stroke();
  ctx.strokeStyle = "#a9c4dc";
  ctx.lineWidth = line * 0.7;
  ctx.stroke();
  ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
  ctx.lineWidth = line * 1.3;
  ctx.beginPath();
  ctx.moveTo(-s * 0.195, -s * 0.24);
  ctx.quadraticCurveTo(-s * 0.18, -s * 0.38, -s * 0.09, -s * 0.44);
  ctx.moveTo(-s * 0.2, -s * 0.17);
  ctx.lineTo(-s * 0.201, -s * 0.18);
  ctx.stroke();
  collar(ctx, s, true);
  ctx.strokeStyle = INK;
  ctx.lineWidth = line * 2.8;
  ctx.stroke();
  ctx.strokeStyle = "#dfe3ec";
  ctx.lineWidth = line * 1.1;
  ctx.stroke();
}

/** @param {Ctx} ctx @param {number} s @param {number} clock */
function pilot(ctx, s, clock) {
  const skin = "#7bd85a", line = Math.max(1, s * 0.022), a = -1.1 + Math.sin(clock * 8) * 0.35, hx = s * 0.08 + Math.cos(a) * s * 0.12, hy = -s * 0.14 + Math.sin(a) * s * 0.12;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(s * 0.08, -s * 0.12);
  ctx.lineTo(hx, hy);
  for (const side of [-1, 1]) {
    ctx.moveTo(side * s * 0.03, -s * 0.34);
    ctx.quadraticCurveTo(side * s * 0.04, -s * 0.41, side * s * 0.075, -s * 0.43);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = s * 0.032 + line * 2;
  ctx.stroke();
  ctx.strokeStyle = skin;
  ctx.lineWidth = s * 0.032;
  ctx.stroke();
  ctx.beginPath();
  rr(ctx, -s * 0.1, -s * 0.2, s * 0.2, s * 0.16, s * 0.06);
  ctx.moveTo(hx + s * 0.028, hy);
  ctx.arc(hx, hy, s * 0.028, 0, TAU);
  ctx.moveTo(s * 0.105, -s * 0.28);
  ctx.ellipse(0, -s * 0.28, s * 0.105, s * 0.092, 0, 0, TAU);
  ctx.strokeStyle = INK;
  ctx.lineWidth = line;
  ctx.stroke();
  ctx.fillStyle = skin;
  ctx.fill();
  ctx.fillStyle = LIGHTS[0];
  for (const side of [-1, 1]) disc(ctx, side * s * 0.078, -s * 0.435, s * 0.022);
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(0, -s * 0.235, s * 0.025, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.lineWidth = line * 0.6;
  ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath();
  for (const side of [-1, 1]) {
    ctx.moveTo(side * s * 0.045, -s * 0.285);
    ctx.ellipse(side * s * 0.045, -s * 0.285, s * 0.03, s * 0.042, side * 0.35, 0, TAU);
  }
  ctx.fill();
  ctx.fillStyle = PALETTE.ink;
  for (const side of [-1, 1]) disc(ctx, side * s * 0.045 - s * 0.008, -s * 0.302, s * 0.01);
}

/** @type {Move} */
export function saucer(ctx, s, clock) {
  ctx.save();
  ctx.translate(0, Math.sin(clock * 3) * s * 0.05);
  ctx.rotate(Math.sin(clock * 2) * 0.1);
  layer(ctx, "hull", s, 0.56, hull);
  pilot(ctx, s, clock);
  layer(ctx, "dome", s, 0.56, dome);
  [-0.4, -0.2, 0, 0.2, 0.4].forEach((x, i) => {
    ctx.fillStyle = LIGHTS[(i + Math.floor(clock * 4)) % LIGHTS.length];
    disc(ctx, x * s, s * (0.018 + 0.105 * Math.sqrt(1 - (x / 0.5) ** 2)), s * 0.022);
  });
  ctx.restore();
}

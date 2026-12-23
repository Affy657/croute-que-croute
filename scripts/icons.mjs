import { writeFileSync } from "node:fs";
import { Resvg } from "@resvg/resvg-js";
import { wavy } from "../public/js/app/art/kit.js";
import { PORES } from "../public/js/app/sprites.js";

const toast = "M-14 21 Q-20 21 -20 15 L-20 -5.04 C-26.4 -26.04 -2.4 -29.4 0 -19.32 C2.4 -29.4 26.4 -26.04 20 -5.04 L20 15 Q20 21 14 21 Z";
const GAME = { bg: "#0d0b24", star: "#fff6e0" };

const jet = (x, y, w, l, color) => `<path d="M${x - w * 0.8} ${y} C${x - w * 1.5} ${y + l * 0.38} ${x - w * 0.35} ${y + l * 0.62} ${x} ${y + l} C${x + w * 0.35} ${y + l * 0.62} ${x + w * 1.5} ${y + l * 0.38} ${x + w * 0.8} ${y} Z" fill="${color}"/>`;

const deg = (a) => (a * 180) / Math.PI;
const pores = PORES.map(([x, y, rx, ry, a]) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" transform="rotate(${deg(a)} ${x} ${y})"/>`).join("");

function melted() {
  const points = [], add = (x, y) => points.push(x.toFixed(2) + " " + y.toFixed(2));
  wavy({ beginPath() {}, moveTo: add, lineTo: add, closePath() {} }, 0, 4, 10, 7, 0.12, 5);
  return `M${points.join("L")}Z`;
}

function gleam() {
  const [cx, cy, rx, ry, turn, from, to] = [-10.5, -14.5, 7.6, 7, -0.2, Math.PI * 1.02, Math.PI * 1.55];
  const at = (a) => `${(cx + rx * Math.cos(a) * Math.cos(turn) - ry * Math.sin(a) * Math.sin(turn)).toFixed(2)} ${(cy + rx * Math.cos(a) * Math.sin(turn) + ry * Math.sin(a) * Math.cos(turn)).toFixed(2)}`;
  return `M${at(from)}A${rx} ${ry} ${deg(turn).toFixed(2)} 0 1 ${at(to)}`;
}

function svg(pad, theme) {
  const size = 80 + pad * 2;
  const booster = (bx) => `
    ${[["#ff7a1a", 1], ["#ffcf33", 0.67], ["#fff6e0", 0.35]].map(([color, k]) => jet(bx, 26, 4.4 * k, 19 * k, color)).join("")}
    <rect x="${bx - 5}" y="13" width="10" height="14" rx="3" fill="#d5dbe8" stroke="#0d0b24" stroke-width="1.8"/>
    <rect x="${bx + 1.6}" y="21" width="2.5" height="3" fill="#aab3c9"/>
    <rect x="${bx - 3.4}" y="21" width="1.8" height="3" fill="#f7f9ff"/>
    <rect x="${bx - 4.1}" y="24" width="8.2" height="1.7" fill="#d08a45"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-40 - pad} ${-32 - pad} ${size} ${size}">
  <rect x="${-40 - pad}" y="${-32 - pad}" width="${size}" height="${size}" fill="${theme.bg}"/>
  <circle cx="${-24 - pad / 3}" cy="${-20 - pad / 3}" r="1.2" fill="${theme.star}" opacity="0.8"/>
  <circle cx="${27 + pad / 3}" cy="${-12 - pad / 4}" r="0.9" fill="${theme.star}" opacity="0.7"/>
  <circle cx="${-29 - pad / 4}" cy="${30 + pad / 3}" r="0.8" fill="${theme.star}" opacity="0.6"/>
  ${booster(-12)}
  ${booster(12)}
  <path d="${toast}" fill="#c0712f" stroke="#0d0b24" stroke-width="2.2" stroke-linejoin="round"/>
  <path d="${toast}" fill="#3a1018" opacity="0.3"/>
  <path d="${toast}" transform="translate(-0.7 -0.6) scale(0.93)" fill="#c0712f"/>
  <path d="${toast}" transform="translate(-0.3 1.6) scale(0.82)" fill="#3a1018" opacity="0.3"/>
  <path d="${toast}" transform="translate(0 2) scale(0.78)" fill="#e9b26d"/>
  <path d="${toast}" transform="translate(0.2 2.2) scale(0.69)" fill="#f6c983"/>
  <path d="${gleam()}" fill="none" stroke="#ffecc8" stroke-width="1.7" stroke-linecap="round" opacity="0.5"/>
  <g fill="#c0712f" opacity="0.5">${pores}</g>
  <path d="${melted()}" fill="#ffc83c" opacity="0.45"/>
  <rect x="-7" y="-5.5" width="14" height="11" rx="3" fill="#f2c94c" transform="translate(-1 3.8) rotate(10.3)"/>
  <rect x="-7" y="-5.5" width="14" height="9.5" rx="3" fill="#ffe27a" transform="translate(-1 3) rotate(10.3)"/>
  <rect x="-5" y="-4" width="6" height="2" rx="1" fill="#fff6c8" transform="translate(-1 3) rotate(10.3)"/>
</svg>`;
}

const render = (file, width, pad, theme) => {
  const png = new Resvg(svg(pad, theme), { fitTo: { mode: "width", value: width } }).render().asPng();
  writeFileSync(file, png);
};

render("public/icons/icon-192.png", 192, 4, GAME);
render("public/icons/icon-512.png", 512, 4, GAME);
render("public/icons/icon-maskable-512.png", 512, 22, GAME);
render("public/icons/apple-touch-icon.png", 180, 10, GAME);
writeFileSync("public/icons/icon.svg", svg(4, GAME));

console.log("icônes générées");

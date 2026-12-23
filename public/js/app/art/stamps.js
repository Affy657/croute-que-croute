/** @returns {Stamps} */
export function createStamps() {
  /** @type {Map<string, Stamp>} */
  const kept = new Map();
  let sharp = 1;
  return {
    sharpen(k) {
      if (k === sharp) return;
      sharp = k;
      kept.clear();
    },
    still(ctx, slot, key, [x, y, w, h], draw) {
      let s = kept.get(slot);
      if (!s) {
        const cv = document.createElement("canvas");
        cv.width = Math.ceil(w * sharp);
        cv.height = Math.ceil(h * sharp);
        kept.set(slot, s = { cv, g: /** @type {Ctx} */ (cv.getContext("2d")), key: null });
      }
      if (s.key !== key) {
        s.key = key;
        s.g.setTransform(1, 0, 0, 1, 0, 0);
        s.g.clearRect(0, 0, s.cv.width, s.cv.height);
        s.g.setTransform(sharp, 0, 0, sharp, -x * sharp, -y * sharp);
        s.g.save();
        draw(s.g);
        s.g.restore();
      }
      ctx.drawImage(s.cv, x, y, s.cv.width / sharp, s.cv.height / sharp);
    }
  };
}

/** @type {Still} */
export const direct = (ctx, slot, key, box, draw) => {
  ctx.save();
  draw(ctx);
  ctx.restore();
};

/** CanvasRenderingContext2D.roundRect is missing in Safari < 16 and Firefox < 112. */
export function installPolyfills() {
  const proto = CanvasRenderingContext2D.prototype as CanvasRenderingContext2D & { roundRect?: unknown };
  if (typeof proto.roundRect === 'function') return;
  proto.roundRect = function (this: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radii: number | number[] = 0) {
    const r = Array.isArray(radii) ? radii : [radii];
    const [tl, tr = tl, br = tl, bl = tr] = r.length === 3 ? [r[0], r[1], r[2], r[1]] : r;
    const k = Math.min(1, w / (tl + tr || 1), w / (bl + br || 1), h / (tl + bl || 1), h / (tr + br || 1));
    const [a, b, c, d] = [tl * k, tr * k, br * k, bl * k];
    this.moveTo(x + a, y);
    this.lineTo(x + w - b, y);
    this.arcTo(x + w, y, x + w, y + b, b);
    this.lineTo(x + w, y + h - c);
    this.arcTo(x + w, y + h, x + w - c, y + h, c);
    this.lineTo(x + d, y + h);
    this.arcTo(x, y + h, x, y + h - d, d);
    this.lineTo(x, y + a);
    this.arcTo(x, y, x + a, y, a);
    this.closePath();
  };
}

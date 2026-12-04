import type { Img } from './types';

function mk(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

const F = 'Inter Variable, Inter, system-ui, sans-serif';

function rrect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

/** A fake SaaS landing page so the app is usable (and testable) before any upload. */
export function sampleDesktop(variant = 0): Img {
  const hues = [['#6366f1', '#a855f7'], ['#f97316', '#ec4899'], ['#10b981', '#0ea5e9']][variant % 3];
  const [c, ctx] = mk(1440, 2600);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 1440, 2600);
  // nav
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 30px ${F}`;
  ctx.textBaseline = 'middle';
  ctx.fillText('◆ Lumen', 80, 56);
  ctx.font = `500 20px ${F}`;
  ctx.fillStyle = '#475569';
  ['Product', 'Pricing', 'Docs', 'Blog'].forEach((l, i) => ctx.fillText(l, 820 + i * 120, 56));
  const g = ctx.createLinearGradient(1200, 30, 1360, 80);
  g.addColorStop(0, hues[0]);
  g.addColorStop(1, hues[1]);
  ctx.fillStyle = g;
  rrect(ctx, 1230, 28, 130, 56, 28);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `600 20px ${F}`;
  ctx.textAlign = 'center';
  ctx.fillText('Sign up', 1295, 57);
  ctx.textAlign = 'left';
  // hero bg
  const hg = ctx.createRadialGradient(720, 360, 50, 720, 360, 700);
  hg.addColorStop(0, `${hues[0]}33`);
  hg.addColorStop(1, '#ffffff00');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 100, 1440, 800);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 84px ${F}`;
  ctx.fillText('Ship faster with', 720, 270);
  const tg = ctx.createLinearGradient(400, 0, 1040, 0);
  tg.addColorStop(0, hues[0]);
  tg.addColorStop(1, hues[1]);
  ctx.fillStyle = tg;
  ctx.fillText('beautiful interfaces', 720, 370);
  ctx.fillStyle = '#64748b';
  ctx.font = `400 28px ${F}`;
  ctx.fillText('The all-in-one toolkit for teams who care about design.', 720, 460);
  ctx.fillStyle = g;
  rrect(ctx, 520, 520, 210, 68, 34);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `600 24px ${F}`;
  ctx.fillText('Get started', 625, 555);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 2;
  rrect(ctx, 750, 520, 170, 68, 34);
  ctx.stroke();
  ctx.fillStyle = '#0f172a';
  ctx.fillText('Demo', 835, 555);
  // dashboard preview
  ctx.shadowColor = 'rgba(15,23,42,0.18)';
  ctx.shadowBlur = 50;
  ctx.shadowOffsetY = 20;
  ctx.fillStyle = '#f8fafc';
  rrect(ctx, 220, 680, 1000, 520, 24);
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#e2e8f0';
  rrect(ctx, 250, 710, 200, 460, 14);
  ctx.fill();
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i === 1 ? hues[0] : '#cbd5e1';
    rrect(ctx, 270, 740 + i * 62, 160, 24, 12);
    ctx.fill();
  }
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#fff';
    rrect(ctx, 480 + i * 245, 710, 225, 120, 14);
    ctx.fill();
    ctx.fillStyle = '#94a3b8';
    ctx.font = `500 16px ${F}`;
    ctx.textAlign = 'left';
    ctx.fillText(['Revenue', 'Users', 'Growth'][i], 500 + i * 245, 745);
    ctx.fillStyle = '#0f172a';
    ctx.font = `800 36px ${F}`;
    ctx.fillText(['$48.2k', '12,480', '+24%'][i], 500 + i * 245, 795);
  }
  ctx.fillStyle = '#fff';
  rrect(ctx, 480, 860, 715, 310, 14);
  ctx.fill();
  ctx.strokeStyle = hues[0];
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let i = 0; i <= 40; i++) {
    const x = 510 + i * 16.5;
    const y = 1100 - (Math.sin(i / 5) * 40 + i * 4 + 20);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  // features
  ctx.textAlign = 'center';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 52px ${F}`;
  ctx.fillText('Everything you need', 720, 1380);
  ctx.fillStyle = '#64748b';
  ctx.font = `400 24px ${F}`;
  ctx.fillText('Powerful features, zero friction.', 720, 1440);
  const feats = [['⚡', 'Fast'], ['🎨', 'Beautiful'], ['🔒', 'Secure']];
  feats.forEach((f, i) => {
    const x = 140 + i * 420;
    ctx.fillStyle = '#f8fafc';
    rrect(ctx, x, 1520, 380, 360, 24);
    ctx.fill();
    ctx.fillStyle = `${hues[i % 2]}22`;
    rrect(ctx, x + 36, 1556, 84, 84, 20);
    ctx.fill();
    ctx.font = `400 40px ${F}`;
    ctx.fillStyle = '#000';
    ctx.fillText(f[0], x + 78, 1600);
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 30px ${F}`;
    ctx.fillText(f[1], x + 36, 1700);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 20px ${F}`;
    ctx.fillText('Lorem ipsum dolor sit amet,', x + 36, 1750);
    ctx.fillText('consectetur adipiscing elit.', x + 36, 1782);
    ctx.textAlign = 'center';
  });
  // CTA band
  const bg = ctx.createLinearGradient(120, 2000, 1320, 2300);
  bg.addColorStop(0, hues[0]);
  bg.addColorStop(1, hues[1]);
  ctx.fillStyle = bg;
  rrect(ctx, 120, 2010, 1200, 300, 36);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `800 52px ${F}`;
  ctx.fillText('Ready to get started?', 720, 2130);
  ctx.fillStyle = '#fff';
  rrect(ctx, 620, 2200, 200, 62, 31);
  ctx.fill();
  ctx.fillStyle = hues[0];
  ctx.font = `700 22px ${F}`;
  ctx.fillText('Try it free', 720, 2231);
  ctx.fillStyle = '#94a3b8';
  ctx.font = `400 18px ${F}`;
  ctx.fillText('© 2026 Lumen Inc.', 720, 2500);
  return c;
}

export function sampleMobile(variant = 0): Img {
  const hues = [['#6366f1', '#a855f7'], ['#f97316', '#ec4899'], ['#10b981', '#0ea5e9']][variant % 3];
  const [c, ctx] = mk(780, 1700);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 780, 1700);
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 36px ${F}`;
  ctx.fillText('◆ Lumen', 50, 110);
  ctx.font = `400 44px ${F}`;
  ctx.fillText('☰', 680, 110);
  const g = ctx.createLinearGradient(0, 300, 780, 700);
  g.addColorStop(0, hues[0]);
  g.addColorStop(1, hues[1]);
  ctx.fillStyle = '#0f172a';
  ctx.font = `800 80px ${F}`;
  ctx.fillText('Ship faster', 50, 300);
  ctx.fillText('with', 50, 390);
  ctx.fillStyle = g;
  ctx.fillText('beautiful', 50, 480);
  ctx.fillText('interfaces', 50, 570);
  ctx.fillStyle = '#64748b';
  ctx.font = `400 30px ${F}`;
  ctx.fillText('The all-in-one toolkit for', 50, 670);
  ctx.fillText('teams who care about design.', 50, 714);
  ctx.fillStyle = g;
  rrect(ctx, 50, 780, 680, 100, 50);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = `700 32px ${F}`;
  ctx.textAlign = 'center';
  ctx.fillText('Get started', 390, 832);
  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#f8fafc';
    rrect(ctx, 50, 960 + i * 220, 680, 190, 28);
    ctx.fill();
    ctx.fillStyle = `${hues[i % 2]}33`;
    rrect(ctx, 80, 990 + i * 220, 90, 90, 22);
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 32px ${F}`;
    ctx.fillText(['Fast', 'Beautiful', 'Secure'][i], 200, 1015 + i * 220);
    ctx.fillStyle = '#94a3b8';
    ctx.font = `400 24px ${F}`;
    ctx.fillText('Lorem ipsum dolor sit amet.', 200, 1065 + i * 220);
  }
  return c;
}

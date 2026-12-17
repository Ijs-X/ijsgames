'use strict';
// ============================================================================
// Pincéis de cartoon dos anos 30: contorno grosso, olhos de torta, luvas,
// membros de mangueira de borracha, sapatões
// ============================================================================
const PAL = {
  ink: '#1b1410', paper: '#efe2c4', cream: '#f7edd3', white: '#fffaf0',
  red: '#c9392c', darkred: '#8c2219', blue: '#3c6fa8', navy: '#24405f', yellow: '#e9b83b', orange: '#df7a2e',
  green: '#5d9a48', darkgreen: '#36632c', teal: '#3f9a92', purple: '#7a4b9a', pink: '#ff5aa5', grey: '#8d8a83',
  lightgrey: '#c9c3b5', brown: '#7b5232', tan: '#d9b27c', black: '#1b1410', sky: '#a9c7c4', gold: '#e3a72b',
};
const FONT_TOON = '"Toon", "Arial Black", sans-serif';
const FONT_SLAB = '"Slab", Georgia, serif';

const D = {
  lw: 4,
  ink(w) { ctx.strokeStyle = PAL.ink; ctx.lineWidth = w || this.lw; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; },
  fs(fill, w) { if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (w !== 0) { this.ink(w); ctx.stroke(); } },
  circle(x, y, r, fill, w) { ctx.beginPath(); ctx.arc(x, y, Math.max(0.1, r), 0, TAU); this.fs(fill, w); },
  ellipse(x, y, rx, ry, fill, w, rot) { ctx.beginPath(); ctx.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot || 0, 0, TAU); this.fs(fill, w); },
  rrect(x, y, w, h, r, fill, lw) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); this.fs(fill, lw);
  },
  poly(pts, fill, w) { ctx.beginPath(); ctx.moveTo(pts[0], pts[1]); for (let i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]); ctx.closePath(); this.fs(fill, w); },
  line(x1, y1, x2, y2, w, col) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = col || PAL.ink; ctx.lineWidth = w || 4; ctx.lineCap = 'round'; ctx.stroke(); },
  shadow(x, y, w, a) { ctx.save(); ctx.globalAlpha = a == null ? 0.25 : a; ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.18, 0, 0, TAU); ctx.fill(); ctx.restore(); },
  // olho de torta (pupila com um corte em cunha, clássico dos anos 30)
  pieEye(x, y, rx, ry, lx, ly, blink, angry) {
    if (blink > 0.85) { this.line(x - rx, y, x + rx, y, 3.5); return; }
    ctx.save();
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry * (1 - blink), 0, 0, TAU);
    ctx.fillStyle = PAL.white; ctx.fill(); this.ink(3); ctx.stroke();
    ctx.clip();
    const px = x + (lx || 0) * rx * 0.35, py = y + (ly || 0) * ry * 0.3 + ry * 0.12;
    ctx.beginPath(); ctx.ellipse(px, py, rx * 0.55, ry * 0.68, 0, 0, TAU); ctx.fillStyle = PAL.ink; ctx.fill();
    // corte em cunha
    ctx.beginPath(); ctx.moveTo(px + rx * 0.05, py - ry * 0.1);
    ctx.lineTo(px + rx * 0.55, py - ry * 0.55); ctx.lineTo(px + rx * 0.62, py - ry * 0.05); ctx.closePath();
    ctx.fillStyle = PAL.white; ctx.fill();
    ctx.restore();
    if (angry) {
      ctx.save(); ctx.lineWidth = 5; ctx.strokeStyle = PAL.ink; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - rx * 1.05, y - ry * (angry > 0 ? 1.25 : 0.95)); ctx.lineTo(x + rx * 1.05, y - ry * (angry > 0 ? 0.95 : 1.25)); ctx.stroke(); ctx.restore();
    }
  },
  // membro de mangueira: curva com contorno
  noodle(x1, y1, x2, y2, bend, width, col) {
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const dx = x2 - x1, dy = y2 - y1, L = Math.hypot(dx, dy) || 1;
    const cx = mx + (-dy / L) * bend, cy = my + (dx / L) * bend;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = width + 6; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.quadraticCurveTo(cx, cy, x2, y2);
    ctx.strokeStyle = col || PAL.ink; ctx.lineWidth = width; ctx.stroke();
  },
  // luva branca de desenho
  glove(x, y, s, ang, fist, col) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(ang || 0); ctx.scale(s, s);
    const c = col || PAL.white;
    // punho (manguito)
    this.rrect(-13, -8, 8, 16, 3, c, 3);
    if (fist) {
      this.ellipse(4, 0, 12, 11, c, 3);
      this.line(0, -5, 9, -5, 2.5); this.line(0, 0, 10, 0, 2.5); this.line(0, 5, 9, 5, 2.5);
      this.ellipse(0, -9, 5, 4, c, 3);
    } else {
      ctx.beginPath();
      ctx.moveTo(-5, -9); ctx.quadraticCurveTo(10, -16, 18, -6); ctx.quadraticCurveTo(22, 0, 18, 5);
      ctx.quadraticCurveTo(10, 14, -5, 9); ctx.closePath(); this.fs(c, 3);
      this.line(6, -4, 15, -3, 2.5); this.line(6, 2, 15, 2, 2.5);
      this.ellipse(2, -11, 6, 4, c, 3, -0.4);
    }
    ctx.restore();
  },
  shoe(x, y, s, dir, col) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * (dir || 1), s);
    ctx.beginPath(); ctx.moveTo(-10, 0); ctx.quadraticCurveTo(-12, -14, 4, -13); ctx.quadraticCurveTo(22, -12, 22, -2);
    ctx.quadraticCurveTo(22, 4, 10, 4); ctx.lineTo(-8, 4); ctx.quadraticCurveTo(-12, 4, -10, 0); ctx.closePath();
    this.fs(col || PAL.ink, 3);
    ctx.globalAlpha = 0.35; this.ellipse(8, -8, 6, 3, PAL.white, 0); ctx.globalAlpha = 1;
    ctx.restore();
  },
  // boca: open 0..1, smile -1..1
  mouth(x, y, w, open, smile, teeth, tongue) {
    const h = Math.max(2, open * w * 0.7);
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y);
    ctx.quadraticCurveTo(x, y + smile * w * 0.35 - h * 0.1, x + w / 2, y);
    ctx.quadraticCurveTo(x, y + smile * w * 0.35 + h, x - w / 2, y);
    ctx.closePath();
    if (open > 0.08) {
      this.fs('#3a1210', 3.5);
      ctx.save(); ctx.clip();
      if (tongue !== false) this.ellipse(x, y + smile * w * 0.2 + h * 0.85, w * 0.28, h * 0.4, '#d4544a', 0);
      if (teeth) { ctx.fillStyle = PAL.white; ctx.fillRect(x - w / 2, y - 4, w, 7 + smile * 6); }
      ctx.restore();
    } else { ctx.lineWidth = 4; ctx.strokeStyle = PAL.ink; ctx.stroke(); }
  },
  // brilho cartoon (reflexo)
  shine(x, y, r) { ctx.save(); ctx.globalAlpha = 0.55; this.ellipse(x, y, r, r * 0.55, PAL.white, 0, -0.6); ctx.restore(); },
  text(str, x, y, size, fill, opts) {
    opts = opts || {};
    ctx.save();
    ctx.font = (opts.font === 'slab' ? '' : '') + size + 'px ' + (opts.font === 'slab' ? FONT_SLAB : FONT_TOON);
    ctx.textAlign = opts.align || 'center'; ctx.textBaseline = opts.base || 'middle';
    if (opts.rot) { ctx.translate(x, y); ctx.rotate(opts.rot); x = 0; y = 0; }
    if (opts.outline !== 0) {
      ctx.lineJoin = 'round'; ctx.strokeStyle = opts.stroke || PAL.ink; ctx.lineWidth = opts.outline || Math.max(4, size * 0.16);
      ctx.strokeText(str, x, y);
    }
    if (opts.shadow) { ctx.fillStyle = PAL.ink; ctx.fillText(str, x + size * 0.06, y + size * 0.08); }
    ctx.fillStyle = fill || PAL.cream; ctx.fillText(str, x, y);
    ctx.restore();
  },
  // estrelinhas de "tontura"/impacto
  star(x, y, r, fill, rot) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot || 0);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = (i / 10) * TAU - Math.PI / 2, rr = i % 2 ? r * 0.45 : r; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); this.fs(fill || PAL.yellow, 3); ctx.restore();
  },
  // nuvenzinha cartoon (fumaça)
  puff(x, y, r, fill, w) {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ctx.moveTo(x + Math.cos(a) * r * 0.6 + r * 0.55, y + Math.sin(a) * r * 0.6); ctx.arc(x + Math.cos(a) * r * 0.6, y + Math.sin(a) * r * 0.6, r * 0.55, 0, TAU); }
    ctx.moveTo(x + r * 0.7, y); ctx.arc(x, y, r * 0.7, 0, TAU);
    // contorno só por fora: traço grosso primeiro, preenchimento por cima
    if (w !== 0) { this.ink((w == null ? 3 : w) * 2); ctx.stroke(); }
    ctx.fillStyle = fill || PAL.cream; ctx.fill();
  },
};

'use strict';
// ============================================================================
// LUMI — jogo de puzzle com luz
// ============================================================================
const W = 1280, H = 720, TAU = Math.PI * 2;
const cv = document.getElementById('c'), ctx = cv.getContext('2d');
let SCALE = 1, OFFX = 0, OFFY = 0;
function resize() {
  const ww = window.innerWidth, wh = window.innerHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
  SCALE = Math.min(ww / W, wh / H); OFFX = (ww - W * SCALE) / 2; OFFY = (wh - H * SCALE) / 2;
  cv.width = ww * dpr; cv.height = wh * dpr; cv.style.width = ww + 'px'; cv.style.height = wh + 'px';
  ctx.setTransform(dpr * SCALE, 0, 0, dpr * SCALE, dpr * OFFX, dpr * OFFY);
  BG.cache = {};
}
window.addEventListener('resize', resize);

const COL = { 1: '#ff5a6e', 2: '#5dff9b', 3: '#ffe45a', 4: '#5aa8ff', 5: '#ff6bf0', 6: '#5af2ff', 7: '#fff3d0' };
const COLNAME = { 1: 'vermelho', 2: 'verde', 3: 'amarelo', 4: 'azul', 5: 'magenta', 6: 'ciano', 7: 'branco' };
const FONT = (s, b) => `${b ? 700 : 500} ${s}px Quicksand, sans-serif`;
const TFONT = (s) => `700 ${s}px Comfortaa, Quicksand, sans-serif`;
const ease = { out: (x) => 1 - Math.pow(1 - x, 3), inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2), back: (x) => 1 + 2.7 * Math.pow(x - 1, 3) + 1.7 * Math.pow(x - 1, 2) };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function hash(i) { const s = Math.sin(i * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }

// ---------------------------------------------------------------- salvamento
const Save = {
  key: 'lumi_save_v1',
  d: { done: {}, hint: {}, story: {}, music: 0.7, sfx: 0.8, ending: false },
  load() { try { Object.assign(this.d, JSON.parse(localStorage.getItem(this.key) || '{}')); } catch (e) {} },
  write() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) {} },
};
Save.load();
const TOTAL = LEVELS.reduce((a, c) => a + c.levels.length, 0);
const gidx = (c, l) => c * 6 + l;
function isDone(c, l) { return !!Save.d.done[c + '-' + l]; }
function isOpen(c, l) { const g = gidx(c, l); if (g === 0) return true; const pc = Math.floor((g - 1) / 6), pl = (g - 1) % 6; return isDone(pc, pl); }
function doneCount() { return Object.keys(Save.d.done).length; }

// ---------------------------------------------------------------- entrada
const Mouse = { x: 0, y: 0, down: false, right: false, clicked: false, rclicked: false, released: false, wheel: 0 };
function toLogical(e) { return { x: (e.clientX - OFFX) / SCALE, y: (e.clientY - OFFY) / SCALE }; }
cv.addEventListener('mousemove', (e) => { const p = toLogical(e); Mouse.x = p.x; Mouse.y = p.y; });
cv.addEventListener('mousedown', (e) => { Sound.init(); const p = toLogical(e); Mouse.x = p.x; Mouse.y = p.y; if (e.button === 2) { Mouse.rclicked = true; } else { Mouse.down = true; Mouse.clicked = true; } });
window.addEventListener('mouseup', (e) => { if (e.button !== 2) { Mouse.down = false; Mouse.released = true; } });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
const Keys = { pressed: new Set() };
window.addEventListener('keydown', (e) => { Sound.init(); Keys.pressed.add(e.code); if (e.code === 'F11') { e.preventDefault(); toggleFullscreen(); } if (['Space', 'Tab'].includes(e.code)) e.preventDefault(); });
function kp(...codes) { return codes.some((c) => Keys.pressed.has(c)); }
function toggleFullscreen() { if (window.lumiApp && window.lumiApp.toggleFullscreen) window.lumiApp.toggleFullscreen(); else if (!document.fullscreenElement) document.documentElement.requestFullscreen().catch(() => {}); else document.exitFullscreen(); }

// ---------------------------------------------------------------- desenho básico
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function text(s, x, y, size, col, opt = {}) {
  ctx.save(); ctx.font = opt.title ? TFONT(size) : FONT(size, opt.bold); ctx.textAlign = opt.align || 'center'; ctx.textBaseline = 'middle';
  if (opt.glow) { ctx.shadowColor = opt.glow; ctx.shadowBlur = opt.blur || 18; }
  ctx.globalAlpha *= opt.alpha ?? 1; ctx.fillStyle = col; ctx.fillText(s, x, y); ctx.restore();
}
function glowDot(x, y, r, col, a = 1) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.save(); ctx.globalAlpha *= a; ctx.globalCompositeOperation = 'lighter'; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.restore();
}
function hexA(hex, a) { const n = parseInt(hex.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`; }

// botão genérico (retorna true se clicado)
const UI = { hot: null };
function button(id, x, y, w, h, label, opt = {}) {
  const over = Mouse.x >= x && Mouse.x <= x + w && Mouse.y >= y && Mouse.y <= y + h && !opt.disabled;
  if (over) UI.hot = id;
  const t = Game.t;
  ctx.save();
  const lift = over ? -2 : 0;
  rr(x, y + lift, w, h, h / 2); ctx.fillStyle = opt.disabled ? 'rgba(30,36,60,0.5)' : over ? 'rgba(255,236,180,0.22)' : 'rgba(20,26,48,0.65)'; ctx.fill();
  ctx.lineWidth = 2; ctx.strokeStyle = opt.disabled ? 'rgba(255,255,255,0.12)' : over ? 'rgba(255,230,160,0.9)' : 'rgba(255,240,200,0.35)'; ctx.stroke();
  if (over) glowDot(x + w / 2, y + h / 2, w * 0.6, 'rgba(255,220,140,0.12)');
  text(label, x + w / 2, y + h / 2 + lift + 1, opt.size || 20, opt.disabled ? 'rgba(255,255,255,0.3)' : '#fff6e0', { bold: true });
  ctx.restore();
  if (over && Mouse.clicked) { Mouse.clicked = false; Sound.ui(); return true; }
  return false;
}

// ---------------------------------------------------------------- cenário (floresta à noite)
const PAL = [
  { sky: ['#070d22', '#1b2c55'], tree: ['#050914', '#0b1428', '#122042'], fog: '#3a5a9a', glow: '#ffe7a0', acc: '#ffd98a' },
  { sky: ['#06141f', '#113c48'], tree: ['#03100f', '#071e22', '#0d2f33'], fog: '#3d8c8c', glow: '#a8fff0', acc: '#7ff5e0' },
  { sky: ['#0d0820', '#2d1d58'], tree: ['#07041a', '#120a2e', '#1d1244'], fog: '#6a4caa', glow: '#e0b8ff', acc: '#d1a3ff' },
  { sky: ['#050f26', '#173f6e'], tree: ['#020a1a', '#061a33', '#0b2a4f'], fog: '#3a78c0', glow: '#aee0ff', acc: '#9fd2ff' },
  { sky: ['#14081c', '#45203f'], tree: ['#0b0410', '#1a0a22', '#2a1236'], fog: '#a0507a', glow: '#ffc0d8', acc: '#ffb0c8' },
];
const BG = {
  cache: {},
  get(ch) {
    if (this.cache[ch]) return this.cache[ch];
    const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d');
    const p = PAL[ch];
    const gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, p.sky[0]); gr.addColorStop(1, p.sky[1]); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 220; i++) { const x = hash(i + ch * 999) * W, y = hash(i * 3 + 7) * H * 0.6, s = hash(i + 50) * 1.6 + 0.3; g.globalAlpha = 0.25 + hash(i + 11) * 0.7; g.fillStyle = '#fff'; g.fillRect(x, y, s, s); }
    g.globalAlpha = 1;
    // lua
    const mx = ch % 2 ? W - 110 : 300, my = ch % 2 ? 150 : 96;
    const mg = g.createRadialGradient(mx, my, 10, mx, my, 160); mg.addColorStop(0, hexA(p.glow.length === 7 ? p.glow : '#ffffff', 0.35)); mg.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = mg; g.beginPath(); g.arc(mx, my, 160, 0, TAU); g.fill();
    g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(mx, my, 34, 0, TAU); g.fill();
    g.fillStyle = p.sky[0]; g.globalAlpha = 0.9; g.beginPath(); g.arc(mx + 14, my - 8, 30, 0, TAU); g.fill(); g.globalAlpha = 1;
    // camadas de árvores
    for (let L = 0; L < 3; L++) {
      const base = H - 150 + L * 60, col = p.tree[2 - L];
      g.fillStyle = col;
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= W; x += 20) g.lineTo(x, base + Math.sin(x * 0.01 + L * 2 + ch) * 18);
      g.lineTo(W, H); g.fill();
      const n = 16 - L * 3;
      for (let i = 0; i < n; i++) {
        const x = hash(i * 7 + L * 31 + ch * 5) * W, th = 160 + hash(i + L * 9) * 180 - L * 30, tw = th * 0.42;
        const by = base + Math.sin(x * 0.01 + L * 2 + ch) * 18 + 10;
        g.beginPath();
        for (let k = 0; k < 4; k++) { const yy = by - th * (k / 4), ww = tw * (1 - k / 5); g.moveTo(x - ww / 2, yy); g.lineTo(x, yy - th * 0.38); g.lineTo(x + ww / 2, yy); }
        g.fill(); g.fillRect(x - 5, by - 6, 10, 40);
      }
      // névoa entre as camadas
      const fg = g.createLinearGradient(0, base - 60, 0, base + 80); fg.addColorStop(0, 'rgba(0,0,0,0)'); fg.addColorStop(0.6, hexA(p.fog, 0.14)); fg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = fg; g.fillRect(0, base - 60, W, 140);
    }
    // escurece em volta (vinheta)
    const vg = g.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 800); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, W, H);
    this.cache[ch] = c; return c;
  },
};
// vaga-lumes
const Flies = Array.from({ length: 36 }, (_, i) => ({ x: hash(i) * W, y: 200 + hash(i + 9) * 480, p: hash(i + 3) * TAU, s: 0.3 + hash(i + 5) * 0.7 }));
function drawFlies(ch, k = 1) {
  const col = PAL[ch].acc;
  for (const f of Flies) {
    f.p += 0.01 * f.s; f.x += Math.cos(f.p * 1.3) * 0.35 * f.s; f.y += Math.sin(f.p) * 0.25 * f.s;
    if (f.x < -20) f.x = W + 20; if (f.x > W + 20) f.x = -20;
    const a = (0.4 + 0.6 * Math.abs(Math.sin(Game.t * 0.03 * f.s + f.p * 3))) * k;
    glowDot(f.x, f.y, 10, hexA(col, 0.5), a); ctx.globalAlpha = a; ctx.fillStyle = '#fffbe6'; ctx.fillRect(f.x - 1, f.y - 1, 2, 2); ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- partículas
const Parts = [];
function burst(x, y, n, col, spd = 3, life = 60) { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = Math.random() * spd; Parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.5, life, max: life, col, r: 1.5 + Math.random() * 2.5 }); } }
function updParts() {
  for (const p of Parts) { p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy = p.vy * 0.96 - 0.02; p.life--; }
  for (let i = Parts.length - 1; i >= 0; i--) if (Parts[i].life <= 0) Parts.splice(i, 1);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const p of Parts) { ctx.globalAlpha = p.life / p.max; ctx.fillStyle = p.col; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// ---------------------------------------------------------------- Lumi (a personagem)
const Lumi = {
  x: 150, y: 200, tx: 150, ty: 200, mood: 'calm', moodT: 0, blink: 0, say: null, sayT: 0,
  update() {
    this.x += (this.tx - this.x) * 0.06; this.y += (this.ty - this.y) * 0.06;
    if (this.moodT > 0 && --this.moodT === 0) this.mood = 'calm';
    if (this.sayT > 0) this.sayT--;
    if (Math.random() < 0.006) this.blink = 8;
    if (this.blink > 0) this.blink--;
  },
  happy(t = 120) { this.mood = 'happy'; this.moodT = t; },
  talk(s, t = 600) { this.say = s; this.sayT = t; },
  draw(scale = 1) {
    const t = Game.t, bob = Math.sin(t * 0.05) * 6, x = this.x, y = this.y + bob;
    const happy = this.mood === 'happy', k = happy ? 1.35 : 1;
    const pulse = 1 + Math.sin(t * 0.07) * 0.08;
    ctx.save(); ctx.translate(x, y); ctx.scale(scale, scale);
    ctx.globalCompositeOperation = 'lighter';
    // aura grande
    glowDot(0, 0, 95 * k * pulse, 'rgba(90,170,255,0.30)');
    glowDot(0, 0, 50 * k, 'rgba(140,210,255,0.55)');
    // raios de luz girando devagar
    ctx.save(); ctx.rotate(t * 0.006);
    for (let i = 0; i < 8; i++) {
      ctx.rotate(TAU / 8);
      const len = (46 + Math.sin(t * 0.05 + i * 1.7) * 12) * k;
      const g = ctx.createLinearGradient(0, 0, len, 0); g.addColorStop(0, 'rgba(190,230,255,0.45)'); g.addColorStop(1, 'rgba(120,190,255,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(0, -3); ctx.lineTo(len, 0); ctx.lineTo(0, 3); ctx.closePath(); ctx.fill();
    }
    ctx.restore();
    // anéis de energia
    for (let i = 0; i < 2; i++) {
      const r = ((t * 0.5 + i * 30) % 60) * k;
      ctx.strokeStyle = `rgba(160,215,255,${0.35 * (1 - r / (60 * k))})`; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(0, 0, 14 + r, 0, TAU); ctx.stroke();
    }
    // rastro de fumaça de luz
    for (let i = 0; i < 7; i++) {
      ctx.globalAlpha = 0.16 - i * 0.02; ctx.fillStyle = '#9fd4ff';
      ctx.beginPath(); ctx.arc(-4 - i * 6 + Math.sin(t * 0.08 + i) * 4, 12 + i * 7, 12 - i * 1.4, 0, TAU); ctx.fill();
    }
    ctx.globalAlpha = 1;
    // partículas orbitando
    for (let i = 0; i < 6; i++) {
      const a = t * (happy ? 0.06 : 0.025) + i * TAU / 6, rr2 = (26 + Math.sin(t * 0.04 + i) * 6) * k;
      const px = Math.cos(a) * rr2, py = Math.sin(a) * rr2 * 0.55;
      glowDot(px, py, 7, 'rgba(200,235,255,0.8)'); ctx.fillStyle = '#ffffff'; ctx.fillRect(px - 1, py - 1, 2, 2);
    }
    // núcleo (sem rosto)
    const core = ctx.createRadialGradient(0, 0, 0, 0, 0, 18 * k);
    core.addColorStop(0, '#ffffff'); core.addColorStop(0.45, '#dff2ff'); core.addColorStop(1, 'rgba(120,190,255,0)');
    ctx.fillStyle = core; ctx.beginPath(); ctx.arc(0, 0, 18 * k * pulse, 0, TAU); ctx.fill();
    ctx.restore();
    // balão de fala
    if (this.say && this.sayT > 0) {
      const a = Math.min(1, this.sayT / 30);
      ctx.save(); ctx.globalAlpha = a; ctx.font = FONT(17, true);
      const lines = wrap(this.say, 300);
      const bw = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 34, bh = lines.length * 24 + 22;
      let bx = x + 36, by = y - bh - 12; if (bx + bw > W - 10) bx = x - bw - 36; if (by < 10) by = y + 40;
      rr(bx, by, bw, bh, 16); ctx.fillStyle = 'rgba(255,250,235,0.95)'; ctx.fill();
      lines.forEach((l, i) => text(l, bx + 17, by + 22 + i * 24, 17, '#3a2a40', { align: 'left', bold: true }));
      ctx.restore();
    }
  },
};
function wrap(s, maxW) {
  const out = []; for (const para of s.split('\n')) { let line = ''; for (const w of para.split(' ')) { const t = line ? line + ' ' + w : w; if (ctx.measureText(t).width > maxW && line) { out.push(line); line = w; } else line = t; } out.push(line); } return out;
}

// ---------------------------------------------------------------- peças (desenho)
function drawPiece(c, x, y, s, opt = {}) {
  const t = Game.t;
  ctx.save(); ctx.translate(x, y);
  const k = s / 80;
  ctx.scale(k, k);
  if (c.t === 'wall') {
    ctx.fillStyle = '#2a2f3c'; ctx.beginPath(); ctx.moveTo(-30, 26); ctx.lineTo(-34, -2); ctx.lineTo(-18, -26); ctx.lineTo(10, -30); ctx.lineTo(32, -10); ctx.lineTo(30, 26); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#3b4252'; ctx.beginPath(); ctx.moveTo(-18, -26); ctx.lineTo(10, -30); ctx.lineTo(32, -10); ctx.lineTo(4, -6); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#2f5d46'; ctx.beginPath(); ctx.ellipse(-4, -26, 20, 7, -0.1, 0, TAU); ctx.fill();
    ctx.fillStyle = '#3f7a5a'; ctx.beginPath(); ctx.ellipse(-8, -28, 10, 4, -0.1, 0, TAU); ctx.fill();
  } else if (c.t === 'src') {
    const col = COL[c.c];
    glowDot(0, 0, 60, hexA(col, 0.55));
    ctx.rotate([0, Math.PI / 2, Math.PI, -Math.PI / 2][c.d]);
    ctx.fillStyle = '#1b2236'; rr(-26, -26, 52, 52, 14); ctx.fill();
    ctx.strokeStyle = hexA(col, 0.8); ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-12, -16); ctx.lineTo(18, 0); ctx.lineTo(-12, 16); ctx.closePath(); ctx.fill();
    glowDot(4, 0, 22 + Math.sin(t * 0.1) * 3, '#ffffff', 0.7);
  } else if (c.t === 'tgt') {
    const lit = opt.lit, got = opt.got || 0, need = c.need;
    const col = COL[need];
    if (lit) { glowDot(0, -2, 90, hexA(col, 0.6)); glowDot(0, -2, 40, '#ffffff', 0.8); }
    // corrente / gancho
    ctx.strokeStyle = '#6b5a45'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(0, -36); ctx.lineTo(0, -26); ctx.stroke();
    // lanterna
    ctx.fillStyle = '#3a2f28'; rr(-16, -28, 32, 8, 3); ctx.fill(); rr(-14, 22, 28, 8, 3); ctx.fill();
    const gl = ctx.createLinearGradient(0, -20, 0, 22);
    if (lit) { gl.addColorStop(0, '#ffffff'); gl.addColorStop(1, col); } else { gl.addColorStop(0, hexA(col, 0.25)); gl.addColorStop(1, hexA(col, 0.12)); }
    ctx.fillStyle = gl; rr(-20, -20, 40, 42, 12); ctx.fill();
    ctx.strokeStyle = lit ? '#fff' : hexA(col, 0.7); ctx.lineWidth = 3; ctx.stroke();
    ctx.strokeStyle = 'rgba(40,30,25,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(-7, -20); ctx.lineTo(-7, 22); ctx.moveTo(7, -20); ctx.lineTo(7, 22); ctx.stroke();
    if (lit) { const fl = 1 + Math.sin(t * 0.3) * 0.15; ctx.fillStyle = '#fffbe8'; ctx.beginPath(); ctx.ellipse(0, 2, 5 * fl, 9 * fl, 0, 0, TAU); ctx.fill(); }
    else if (got) { glowDot(0, 0, 30, hexA(COL[got] || '#ffffff', 0.4 + 0.3 * Math.sin(t * 0.4))); }
    // bolinhas das cores que a lanterna pede
    const parts = [1, 2, 4].filter((b) => need & b);
    if (!opt.noDots && (need !== 7 || opt.showMix)) parts.forEach((b, i) => {
      const px = (i - (parts.length - 1) / 2) * 13; ctx.beginPath(); ctx.arc(px, 36, 5, 0, TAU);
      ctx.fillStyle = got & b ? COL[b] : 'rgba(20,20,30,0.85)'; ctx.fill(); ctx.strokeStyle = COL[b]; ctx.lineWidth = 2; ctx.stroke();
    });
  } else if (c.t === 'mir') {
    const fixed = c.fixed;
    ctx.rotate(c.o === 0 ? -Math.PI / 4 : Math.PI / 4);
    ctx.fillStyle = fixed ? '#4a4f5e' : '#7a5435'; rr(-34, -8, 68, 16, 6); ctx.fill();
    const sg = ctx.createLinearGradient(0, -5, 0, 5); sg.addColorStop(0, '#ffffff'); sg.addColorStop(1, '#9fc4e8');
    ctx.fillStyle = sg; rr(-30, -4, 60, 8, 3); ctx.fill();
    if (c.rot) { ctx.rotate(c.o === 0 ? Math.PI / 4 : -Math.PI / 4); ctx.strokeStyle = 'rgba(255,230,160,0.85)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, 0, 30, -0.6, 0.6); ctx.stroke(); ctx.beginPath(); ctx.arc(0, 0, 30, Math.PI - 0.6, Math.PI + 0.6); ctx.stroke(); }
  } else if (c.t === 'spl') {
    ctx.rotate(c.o === 0 ? -Math.PI / 4 : Math.PI / 4);
    glowDot(0, 0, 34, 'rgba(160,230,255,0.35)');
    ctx.fillStyle = 'rgba(170,235,255,0.55)'; ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(-14, -10); ctx.lineTo(14, -10); ctx.lineTo(34, 0); ctx.lineTo(14, 10); ctx.lineTo(-14, 10); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 2.5; ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.beginPath(); ctx.moveTo(-14, -10); ctx.lineTo(-4, 10); ctx.moveTo(14, -10); ctx.lineTo(4, 10); ctx.stroke();
  } else if (c.t === 'fil') {
    const col = COL[c.c];
    glowDot(0, 0, 36, hexA(col, 0.35));
    ctx.fillStyle = '#3a2f28'; ctx.beginPath(); ctx.arc(0, 0, 25, 0, TAU); ctx.fill();
    const fg = ctx.createRadialGradient(-6, -6, 2, 0, 0, 20); fg.addColorStop(0, '#ffffff'); fg.addColorStop(0.35, col); fg.addColorStop(1, hexA(col, 0.6));
    ctx.fillStyle = fg; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.8)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.stroke();
  } else if (c.t === 'por') {
    const pc = ['#c08cff', '#7fe0ff', '#ffb36b'][c.id % 3];
    glowDot(0, 0, 50, hexA(pc, 0.45));
    for (let i = 0; i < 3; i++) { ctx.strokeStyle = hexA(pc, 0.9 - i * 0.25); ctx.lineWidth = 4 - i; ctx.beginPath(); ctx.arc(0, 0, 26 - i * 7, t * 0.05 * (i % 2 ? -1 : 1) + i, t * 0.05 * (i % 2 ? -1 : 1) + i + Math.PI * 1.4); ctx.stroke(); }
    ctx.fillStyle = '#0b0718'; ctx.beginPath(); ctx.arc(0, 0, 9, 0, TAU); ctx.fill();
  } else if (c.t === 'gap') {
    ctx.strokeStyle = 'rgba(150,200,255,0.18)'; ctx.lineWidth = 2;
    for (let i = 0; i < 2; i++) { const r = ((t * 0.4 + i * 20) % 40); ctx.globalAlpha = 1 - r / 40; ctx.beginPath(); ctx.ellipse(0, 0, r, r * 0.45, 0, 0, TAU); ctx.stroke(); }
  }
  ctx.restore();
}
const PIECE_INFO = {
  mir: { name: 'Espelho', desc: 'Desvia a luz em 90°. Clique para girar.', make: () => ({ t: 'mir', o: 0 }) },
  spl: { name: 'Cristal divisor', desc: 'A luz atravessa E reflete: vira duas.', make: () => ({ t: 'spl', o: 0 }) },
  filR: { name: 'Vidro vermelho', desc: 'Só deixa passar o vermelho.', make: () => ({ t: 'fil', c: 1 }) },
  filG: { name: 'Vidro verde', desc: 'Só deixa passar o verde.', make: () => ({ t: 'fil', c: 2 }) },
  filB: { name: 'Vidro azul', desc: 'Só deixa passar o azul.', make: () => ({ t: 'fil', c: 4 }) },
};
const PIECE_ORDER = ['mir', 'spl', 'filR', 'filG', 'filB'];

// ---------------------------------------------------------------- textos
const STORY = [
  'A floresta adormeceu sem luz.\nSó a pequena Lumi ainda brilha.\nCom alguns espelhos, talvez ela consiga reacender as lanternas.',
  'No riacho, a água tingiu as pedras de cor.\nAs lanternas daqui só despertam com a cor certa.',
  'No bosque, cristais antigos dividem a luz em dois caminhos.\nUma só luz pode acender muitas lanternas.',
  'No lago, as lanternas são mais exigentes:\nelas querem cores misturadas.\nVermelho e verde viram amarelo. Verde e azul, ciano.',
  'No coração da floresta, portais antigos ligam lugares distantes.\nÉ a última escuridão. Lumi está quase lá.',
];
const TIPS = {
  '0-0': 'Clique no espelho lá embaixo e depois numa casa por onde a luz passa. Leve a luz até a lanterna!',
  '0-1': 'Clique num espelho já colocado para girar. Botão direito do mouse devolve a peça.',
  '0-3': 'Espelhos de pedra com setinhas não saem do lugar, mas dá para girar clicando neles.',
  '0-4': 'Duas fontes de luz, duas lanternas. Todas precisam acender juntas.',
  '1-0': 'Vidros coloridos só deixam passar a sua cor. A lanterna mostra embaixo a cor que quer.',
  '1-3': 'Fontes coloridas já saem com cor. Luz vermelha num vidro azul... some!',
  '2-0': 'O cristal divisor deixa a luz passar E reflete ao mesmo tempo. Uma luz vira duas!',
  '3-0': 'Lanternas de mistura precisam de duas cores ao mesmo tempo. Vermelho + verde = amarelo!',
  '3-2': 'Dica: luz branca é vermelho + verde + azul. Os vidros separam as cores dela.',
  '4-0': 'Portais: a luz entra num e sai pelo outro da mesma cor, na mesma direção.',
};

// ---------------------------------------------------------------- jogo
const Game = {
  t: 0, scene: 'title', sceneT: 0, fade: 0, next: null, ch: 0,
  go(scene, data) { this.next = { scene, data }; },
  doGo(scene, data) {
    this.scene = scene; this.sceneT = 0; Parts.length = 0; Lumi.say = null;
    if (scene === 'level') Level.start(data.c, data.l);
    if (scene === 'story') { this.storyCh = data.c; this.storyNext = data; this.ch = data.c; Sound.startMusic(data.c); }
    if (scene === 'map') { Sound.startMusic(Math.min(4, this.mapChapter())); this.ch = this.mapChapter(); }
    if (scene === 'title') { Sound.startMusic(0); }
    if (scene === 'ending') { Sound.startMusic(5); }
  },
  mapChapter() { for (let c = 0; c < 5; c++) for (let l = 0; l < 6; l++) if (!isDone(c, l)) return c; return 4; },
  frame() {
    UI.hot = null;
    if (this.next) {
      this.fade = Math.min(1, this.fade + 0.08);
      if (this.fade >= 1) { const n = this.next; this.next = null; this.doGo(n.scene, n.data); }
    } else this.fade = Math.max(0, this.fade - 0.06);
    ctx.clearRect(-OFFX / SCALE, -OFFY / SCALE, W + 2 * OFFX / SCALE, H + 2 * OFFY / SCALE);
    ctx.fillStyle = '#000'; ctx.fillRect(-OFFX / SCALE, -OFFY / SCALE, W + 2 * OFFX / SCALE, H + 2 * OFFY / SCALE);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip();
    const s = this.scene;
    if (s === 'title') Title.frame(); else if (s === 'map') MapScene.frame(); else if (s === 'level') Level.frame();
    else if (s === 'story') StoryScene.frame(); else if (s === 'options') Options.frame(); else if (s === 'ending') Ending.frame();
    if (this.fade > 0) { ctx.fillStyle = `rgba(3,4,12,${this.fade})`; ctx.fillRect(0, 0, W, H); }
    ctx.restore();
    this.t++; this.sceneT++;
    Mouse.clicked = false; Mouse.rclicked = false; Mouse.released = false; Keys.pressed.clear();
    cv.style.cursor = UI.hot ? 'pointer' : 'default';
  },
};

// ---------------------------------------------------------------- título
const Title = {
  frame() {
    const t = Game.t;
    ctx.drawImage(BG.get(0), 0, 0);
    drawFlies(0);
    Lumi.tx = W / 2 + Math.sin(t * 0.01) * 120; Lumi.ty = 300 + Math.cos(t * 0.013) * 30; Lumi.update(); Lumi.draw(1.6);
    const a = Math.min(1, Game.sceneT / 60);
    ctx.save(); ctx.globalAlpha = a;
    text('LUMI', W / 2, 160, 120, '#fff6dc', { title: true, glow: '#ffd98a', blur: 40 });
    text('uma pequena luz na floresta', W / 2, 232, 24, 'rgba(255,240,210,0.8)');
    ctx.restore();
    const bx = W / 2 - 130;
    const any = doneCount() > 0;
    if (button('play', bx, 420, 260, 56, any ? 'Continuar' : 'Jogar', { size: 24 }) || (Game.sceneT > 20 && kp('Enter', 'Space'))) Game.go('map');
    if (button('opt', bx, 490, 260, 50, 'Opções')) { Options.back = 'title'; Game.go('options'); }
    if (button('quit', bx, 554, 260, 50, 'Sair')) { if (window.lumiApp) window.lumiApp.quit(); else window.close(); }
    text(`${doneCount()} / ${TOTAL} lanternas acesas`, W / 2, 660, 18, 'rgba(255,240,210,0.6)');
    updParts();
  },
};

// ---------------------------------------------------------------- história
const StoryScene = {
  frame() {
    const c = Game.storyCh, t = Game.sceneT;
    ctx.drawImage(BG.get(c), 0, 0); ctx.fillStyle = 'rgba(0,0,10,0.45)'; ctx.fillRect(0, 0, W, H);
    drawFlies(c, 0.8);
    Lumi.tx = W / 2; Lumi.ty = 200; Lumi.update(); Lumi.draw(1.4);
    text('Capítulo ' + (c + 1), W / 2, 300, 22, 'rgba(255,240,210,0.7)', { alpha: Math.min(1, t / 40) });
    text(LEVELS[c].name, W / 2, 345, 48, '#fff6dc', { title: true, glow: PAL[c].acc, blur: 26, alpha: Math.min(1, t / 50) });
    STORY[c].split('\n').forEach((ln, i) => text(ln, W / 2, 430 + i * 36, 24, '#f4ecdc', { alpha: clamp((t - 50 - i * 40) / 40, 0, 1) }));
    if (t > 90 && (button('go', W / 2 - 110, 600, 220, 52, 'Continuar') || kp('Enter', 'Space') || (Mouse.clicked && t > 120))) {
      Save.d.story[c] = true; Save.write(); Game.go('level', Game.storyNext);
    }
  },
};

// ---------------------------------------------------------------- mapa
const MapScene = {
  nodes: null,
  layout() {
    if (this.nodes) return this.nodes;
    // caminho que serpenteia pela tela, 5 clareiras
    const centers = [[170, 470], [410, 300], [650, 470], [890, 300], [1120, 450]];
    const n = [];
    centers.forEach(([cx, cy], c) => {
      for (let l = 0; l < 6; l++) { const a = -Math.PI * 0.9 + (l / 5) * Math.PI * 0.8 + Math.PI; n.push({ c, l, x: cx + Math.cos(a) * 90, y: cy + Math.sin(a) * 70 + 40 }); }
    });
    this.centers = centers; this.nodes = n; return n;
  },
  frame() {
    const t = Game.t, ch = Game.ch;
    ctx.drawImage(BG.get(ch), 0, 0); drawFlies(ch, 0.7);
    const nodes = this.layout();
    // caminho de luz entre as clareiras
    ctx.save(); ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.setLineDash([2, 16]); ctx.strokeStyle = 'rgba(255,240,200,0.35)';
    ctx.beginPath(); this.centers.forEach(([x, y], i) => (i ? ctx.lineTo(x, y + 40) : ctx.moveTo(x, y + 40))); ctx.stroke(); ctx.restore();
    let hovered = null;
    for (let c = 0; c < 5; c++) {
      const [cx, cy] = this.centers[c];
      const open = isOpen(c, 0), all = LEVELS[c].levels.every((_, l) => isDone(c, l));
      // grande lanterna da clareira
      const col = all ? PAL[c].acc : open ? 'rgba(255,240,200,0.6)' : 'rgba(120,130,160,0.35)';
      if (all) glowDot(cx, cy - 20, 110, hexA(PAL[c].acc, 0.45));
      ctx.save(); ctx.translate(cx, cy - 20);
      drawPiece({ t: 'tgt', need: 7 }, 0, 0, 90, { lit: all, noDots: true });
      ctx.restore();
      text(LEVELS[c].name, cx, cy - 95, 18, open ? '#fff6dc' : 'rgba(200,210,230,0.45)', { bold: true, glow: all ? PAL[c].acc : null });
    }
    for (const nd of nodes) {
      const open = isOpen(nd.c, nd.l), done = isDone(nd.c, nd.l);
      const over = open && Math.hypot(Mouse.x - nd.x, Mouse.y - nd.y) < 22;
      if (over) { hovered = nd; UI.hot = 'node'; }
      const r = over ? 21 : 18;
      if (done) glowDot(nd.x, nd.y, 40, hexA(PAL[nd.c].acc, 0.5));
      ctx.beginPath(); ctx.arc(nd.x, nd.y, r, 0, TAU);
      ctx.fillStyle = done ? '#fff1c8' : open ? 'rgba(40,46,80,0.9)' : 'rgba(20,22,36,0.8)'; ctx.fill();
      ctx.lineWidth = 3; ctx.strokeStyle = done ? PAL[nd.c].acc : open ? 'rgba(255,240,200,0.8)' : 'rgba(120,130,160,0.3)'; ctx.stroke();
      text(open ? String(nd.l + 1) : '·', nd.x, nd.y + 1, 18, done ? '#3a2a40' : open ? '#fff6dc' : 'rgba(150,160,190,0.5)', { bold: true });
      if (open && !done && Math.sin(t * 0.08) > 0) { ctx.strokeStyle = 'rgba(255,240,200,0.5)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(nd.x, nd.y, r + 6 + Math.sin(t * 0.08) * 3, 0, TAU); ctx.stroke(); }
    }
    // Lumi fica perto da próxima fase
    let cur = nodes.find((n) => isOpen(n.c, n.l) && !isDone(n.c, n.l)) || nodes[nodes.length - 1];
    Lumi.tx = cur.x + 28; Lumi.ty = cur.y - 46; Lumi.update(); Lumi.draw(0.8);
    text('VOLTE A ACENDER A FLORESTA', W / 2, 46, 26, '#fff6dc', { title: true, glow: '#ffd98a' });
    text(`${doneCount()} / ${TOTAL} lanternas`, W / 2, 82, 18, 'rgba(255,240,210,0.7)');
    if (hovered) {
      text(`Fase ${hovered.c + 1}-${hovered.l + 1}` + (isDone(hovered.c, hovered.l) ? '  ✓' : ''), Mouse.x, Mouse.y - 40, 16, '#fff6dc', { bold: true, glow: '#000', blur: 6 });
      if (Mouse.clicked) { Sound.ui(); const d = { c: hovered.c, l: hovered.l }; if (!Save.d.story[hovered.c]) Game.go('story', d); else Game.go('level', d); }
    }
    if (button('back', 24, 24, 130, 44, '‹ Início', { size: 18 }) || kp('Escape')) Game.go('title');
    if (button('opt', W - 154, 24, 130, 44, 'Opções', { size: 18 })) { Options.back = 'map'; Game.go('options'); }
    if (Save.d.ending && button('end', W - 154, 76, 130, 40, 'Final', { size: 16 })) Game.go('ending');
    updParts();
  },
};

// ---------------------------------------------------------------- fase
const Level = {
  c: 0, l: 0, def: null, grid: null, inv: null, hist: [], sel: null, res: null, solvedT: -1, panel: false,
  litPrev: new Set(), drag: null, hint: null, usedHint: false, tipShown: false,
  start(c, l) {
    this.c = c; this.l = l; this.def = LEVELS[c].levels[l]; Game.ch = c; Sound.startMusic(c);
    this.grid = this.def.grid.map((r) => r.map((x) => (x ? Object.assign({}, x) : null)));
    this.inv = Object.assign({}, this.def.inv); this.hist = []; this.sel = PIECE_ORDER.find((k) => this.inv[k] > 0) || null;
    this.solvedT = -1; this.panel = false; this.drag = null; this.hint = null; this.usedHint = false;
    const cs = this.cs();
    this.ox = Math.round((W - this.def.w * cs) / 2); this.oy = Math.round(96 + (470 - this.def.h * cs) / 2);
    this.res = trace(this.def, this.grid); this.litPrev = new Set(this.res.targets.filter((t) => t.lit).map((t) => t.x + ',' + t.y));
    Lumi.x = this.ox - 70; Lumi.y = this.oy + 30;
    const tip = TIPS[c + '-' + l]; if (tip) Lumi.talk(tip, 900);
  },
  cs() { return Math.min(84, Math.floor(450 / this.def.h), Math.floor(900 / this.def.w)); },
  cellAt(px, py) { const cs = this.cs(); const x = Math.floor((px - this.ox) / cs), y = Math.floor((py - this.oy) / cs); return x >= 0 && y >= 0 && x < this.def.w && y < this.def.h ? [x, y] : null; },
  snapshot() { this.hist.push({ grid: this.grid.map((r) => r.map((x) => (x ? Object.assign({}, x) : null))), inv: Object.assign({}, this.inv) }); if (this.hist.length > 200) this.hist.shift(); },
  changed() {
    const before = this.litPrev;
    this.res = trace(this.def, this.grid);
    const now = new Set(this.res.targets.filter((t) => t.lit).map((t) => t.x + ',' + t.y));
    let i = 0; for (const k of now) { if (!before.has(k)) { const [x, y] = k.split(',').map(Number); const p = this.px(x, y); burst(p.x, p.y, 18, COL[this.grid[y][x].need]); Sound.lantern(i); } i++; }
    this.litPrev = now;
    if (this.res.solved && this.solvedT < 0) this.win();
  },
  px(x, y) { const cs = this.cs(); return { x: this.ox + (x + 0.5) * cs, y: this.oy + (y + 0.5) * cs }; },
  win() {
    this.solvedT = 0; Sound.solved(); Lumi.happy(400); Lumi.say = null;
    for (const t of this.res.targets) { const p = this.px(t.x, t.y); burst(p.x, p.y, 40, COL[t.need], 5, 90); }
    const k = this.c + '-' + this.l; Save.d.done[k] = true; if (this.usedHint) Save.d.hint[k] = true; Save.write();
  },
  place(x, y, kind) {
    if (!this.inv[kind]) { Sound.deny(); return; }
    this.snapshot(); this.grid[y][x] = Object.assign({ placed: true, kind }, PIECE_INFO[kind].make()); this.inv[kind]--;
    if (!this.inv[kind]) this.sel = PIECE_ORDER.find((k) => this.inv[k] > 0) || null;
    Sound.place(); const p = this.px(x, y); burst(p.x, p.y, 8, '#fff6dc', 2, 30); this.hint = null; this.changed();
  },
  removeAt(x, y) { const c = this.grid[y][x]; if (!c || !c.placed) return; this.snapshot(); this.inv[c.kind]++; this.grid[y][x] = null; if (!this.sel) this.sel = c.kind; Sound.remove(); this.changed(); },
  rotateAt(x, y) { const c = this.grid[y][x]; if (!c) return; if ((c.placed && (c.t === 'mir' || c.t === 'spl')) || c.rot) { this.snapshot(); c.o ^= 1; Sound.rotate(); this.changed(); } },
  undo() { const h = this.hist.pop(); if (!h) { Sound.deny(); return; } this.grid = h.grid; this.inv = h.inv; Sound.remove(); this.changed(); },
  reset() { if (!this.hist.length) return; this.snapshot(); this.grid = this.def.grid.map((r) => r.map((x) => (x ? Object.assign({}, x) : null))); this.inv = Object.assign({}, this.def.inv); Sound.remove(); this.changed(); },
  showHint() {
    // acha a próxima peça da solução que ainda não está certa
    const rotCells = []; for (let y = 0; y < this.def.h; y++) for (let x = 0; x < this.def.w; x++) { const c = this.grid[y][x]; if (c && c.rot) rotCells.push({ x, y, c }); }
    for (let i = 0; i < rotCells.length; i++) if (rotCells[i].c.o !== this.def.rotSol[i]) { this.hint = { x: rotCells[i].x, y: rotCells[i].y, rot: true, t: 0 }; this.usedHint = true; Sound.select(); return; }
    for (const p of this.def.sol) {
      const c = this.grid[p.y][p.x];
      if (!c || c.kind !== p.kind || (p.o !== undefined && c.o !== p.o)) { this.hint = { x: p.x, y: p.y, kind: p.kind, o: p.o, t: 0 }; this.usedHint = true; Sound.select(); return; }
    }
    // peças sobrando em lugar errado
    for (let y = 0; y < this.def.h; y++) for (let x = 0; x < this.def.w; x++) { const c = this.grid[y][x]; if (c && c.placed && !this.def.sol.some((p) => p.x === x && p.y === y)) { this.hint = { x, y, wrong: true, t: 0 }; this.usedHint = true; return; } }
  },
  trayRects() {
    const kinds = PIECE_ORDER.filter((k) => this.def.inv[k]);
    const bw = 92, gap = 14, tw = kinds.length * bw + (kinds.length - 1) * gap, x0 = W / 2 - tw / 2;
    return kinds.map((k, i) => ({ k, x: x0 + i * (bw + gap), y: 596, w: bw, h: 100 }));
  },
  frame() {
    const t = Game.t, c = this.c, cs = this.cs(), def = this.def;
    const solved = this.solvedT >= 0; if (solved) this.solvedT++;
    ctx.drawImage(BG.get(c), 0, 0);
    if (solved) { ctx.save(); ctx.globalAlpha = Math.min(0.35, this.solvedT / 120); ctx.fillStyle = PAL[c].acc; ctx.globalCompositeOperation = 'overlay'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    drawFlies(c, solved ? 1.4 : 0.7);
    // painel do tabuleiro
    rr(this.ox - 18, this.oy - 18, def.w * cs + 36, def.h * cs + 36, 26); ctx.fillStyle = 'rgba(6,10,24,0.55)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,240,200,0.12)'; ctx.lineWidth = 2; ctx.stroke();
    const hover = this.panel ? null : this.cellAt(Mouse.x, Mouse.y);
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      const cell = this.grid[y][x]; const px = this.ox + x * cs, py = this.oy + y * cs;
      if (cell && cell.t === 'gap') { ctx.fillStyle = 'rgba(10,30,60,0.55)'; rr(px + 3, py + 3, cs - 6, cs - 6, 10); ctx.fill(); continue; }
      const v = hash(x * 13 + y * 7 + c * 31);
      rr(px + 3, py + 3, cs - 6, cs - 6, 12); ctx.fillStyle = `rgba(${34 + v * 12},${44 + v * 12},${66 + v * 14},0.78)`; ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.05)'; ctx.lineWidth = 2; ctx.stroke();
      if (hover && hover[0] === x && hover[1] === y && !cell && this.sel) { rr(px + 3, py + 3, cs - 6, cs - 6, 12); ctx.fillStyle = 'rgba(255,240,200,0.12)'; ctx.fill(); }
    }
    // feixes
    this.drawBeams();
    // peças
    for (let y = 0; y < def.h; y++) for (let x = 0; x < def.w; x++) {
      const cell = this.grid[y][x]; if (!cell || cell.t === 'gap') continue;
      if (this.drag && this.drag.from && this.drag.moved && this.drag.from[0] === x && this.drag.from[1] === y) continue;
      const p = this.px(x, y);
      const tg = this.res.targets.find((q) => q.x === x && q.y === y);
      drawPiece(cell, p.x, p.y, cs, { lit: tg && tg.lit, got: tg && tg.got, showMix: c >= 3 });
      if (cell.placed && hover && hover[0] === x && hover[1] === y) { ctx.strokeStyle = 'rgba(255,240,200,0.6)'; ctx.lineWidth = 2; rr(p.x - cs / 2 + 4, p.y - cs / 2 + 4, cs - 8, cs - 8, 12); ctx.stroke(); }
    }
    // dica
    if (this.hint) {
      const h = this.hint; h.t++; const p = this.px(h.x, h.y), a = 0.45 + 0.35 * Math.sin(t * 0.15);
      ctx.save(); ctx.globalAlpha = a;
      if (h.kind) drawPiece(Object.assign(PIECE_INFO[h.kind].make(), { o: h.o ?? 0 }), p.x, p.y, cs);
      ctx.restore();
      ctx.strokeStyle = h.wrong ? 'rgba(255,120,120,0.9)' : 'rgba(255,236,150,0.9)'; ctx.lineWidth = 3; ctx.setLineDash([6, 6]); ctx.lineDashOffset = -t * 0.5;
      rr(p.x - cs / 2 + 2, p.y - cs / 2 + 2, cs - 4, cs - 4, 14); ctx.stroke(); ctx.setLineDash([]);
      if (h.rot) text('gire este', p.x, p.y + cs / 2 + 12, 14, '#ffe99a', { bold: true });
      if (h.wrong) text('tire este', p.x, p.y + cs / 2 + 12, 14, '#ffb0b0', { bold: true });
    }
    // peça fantasma sob o mouse
    if (!this.panel && !this.drag && hover && this.sel && !this.grid[hover[1]][hover[0]] && this.inv[this.sel]) {
      const p = this.px(hover[0], hover[1]); ctx.save(); ctx.globalAlpha = 0.4; drawPiece(PIECE_INFO[this.sel].make(), p.x, p.y, cs); ctx.restore();
    }
    // bandeja de peças
    this.drawTray();
    // cabeçalho
    text(`${c + 1}-${this.l + 1}`, W / 2, 34, 30, '#fff6dc', { title: true, glow: PAL[c].acc });
    text(LEVELS[c].name, W / 2, 64, 16, 'rgba(255,240,210,0.7)');
    const lit = this.res.targets.filter((q) => q.lit).length;
    text(`Lanternas: ${lit}/${this.res.targets.length}`, W / 2, 86, 15, lit === this.res.targets.length ? '#ffe99a' : 'rgba(255,240,210,0.6)', { bold: true });
    // Lumi
    Lumi.tx = this.ox - 80 + (solved ? Math.sin(t * 0.05) * 30 : 0); Lumi.ty = this.oy + 40 + (solved ? -30 : 0);
    if (Lumi.tx < 70) Lumi.tx = 70;
    Lumi.update(); Lumi.draw();
    if (!this.panel && Math.hypot(Mouse.x - Lumi.x, Mouse.y - Lumi.y) < 30) { UI.hot = 'lumi'; if (Mouse.clicked) { Mouse.clicked = false; const tip = TIPS[c + '-' + this.l] || 'Você consegue! Se travar, use a dica (H).'; Lumi.talk(tip, 600); Sound.select(); } }
    // botões
    if (!this.panel) {
      if (button('map', 24, 20, 120, 42, '‹ Mapa', { size: 17 }) || kp('Escape')) Game.go('map');
      if (button('undo', W - 404, 20, 120, 42, 'Desfazer', { size: 16, disabled: !this.hist.length }) || kp('KeyZ')) this.undo();
      if (button('reset', W - 274, 20, 120, 42, 'Reiniciar', { size: 16 }) || kp('KeyR')) this.reset();
      if (button('hint', W - 144, 20, 120, 42, 'Dica', { size: 16 }) || kp('KeyH')) this.showHint();
      text('Clique: colocar / girar   •   Botão direito: tirar   •   Arraste para mover', W / 2, H - 10, 13, 'rgba(255,240,210,0.4)');
      if (!solved) this.input();
    }
    updParts();
    if (solved && this.solvedT > 90) this.drawPanel();
  },
  drawBeams() {
    const t = Game.t, cs = this.cs();
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
    for (const s of this.res.segs) {
      const a = this.px(s.x1, s.y1), b = this.px(s.x2, s.y2), col = COL[s.m];
      if (Math.hypot(b.x - a.x, b.y - a.y) < 1) continue;
      ctx.strokeStyle = hexA(col, 0.10); ctx.lineWidth = cs * 0.42; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = hexA(col, 0.28); ctx.lineWidth = cs * 0.16; ctx.stroke();
      ctx.strokeStyle = hexA(col, 0.95); ctx.lineWidth = 3; ctx.stroke();
      // faíscas correndo pelo feixe
      const len = Math.hypot(b.x - a.x, b.y - a.y), dx = (b.x - a.x) / len, dy = (b.y - a.y) / len;
      ctx.fillStyle = '#ffffff';
      for (let d = (t * 3) % 34; d < len; d += 34) { ctx.globalAlpha = 0.7; ctx.beginPath(); ctx.arc(a.x + dx * d, a.y + dy * d, 2.2, 0, TAU); ctx.fill(); }
      ctx.globalAlpha = 1;
      if (s.end === 'wall' || s.end === 'out') glowDot(b.x, b.y, cs * 0.3, hexA(col, 0.5));
    }
    ctx.restore();
  },
  drawTray() {
    const rects = this.trayRects();
    if (!rects.length) return;
    const x0 = rects[0].x - 16, x1 = rects[rects.length - 1].x + rects[rects.length - 1].w + 16;
    rr(x0, 586, x1 - x0, 120, 22); ctx.fillStyle = 'rgba(6,10,24,0.6)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,240,200,0.14)'; ctx.lineWidth = 2; ctx.stroke();
    for (const r of rects) {
      const n = this.inv[r.k] || 0, sel = this.sel === r.k, over = !this.panel && Mouse.x > r.x && Mouse.x < r.x + r.w && Mouse.y > r.y && Mouse.y < r.y + r.h;
      if (over) UI.hot = 'tray';
      const lift = sel ? -8 : over ? -4 : 0;
      rr(r.x, r.y + lift, r.w, r.h - 10, 16); ctx.fillStyle = sel ? 'rgba(255,236,180,0.18)' : 'rgba(30,38,66,0.8)'; ctx.fill();
      ctx.strokeStyle = sel ? 'rgba(255,230,160,0.9)' : 'rgba(255,255,255,0.12)'; ctx.lineWidth = 2; ctx.stroke();
      ctx.save(); if (!n) ctx.globalAlpha = 0.3; drawPiece(PIECE_INFO[r.k].make(), r.x + r.w / 2, r.y + lift + 38, 62); ctx.restore();
      rr(r.x + r.w - 30, r.y + lift + 4, 26, 22, 11); ctx.fillStyle = n ? '#ffe99a' : 'rgba(255,255,255,0.15)'; ctx.fill();
      text(String(n), r.x + r.w - 17, r.y + lift + 15, 14, '#2a2030', { bold: true });
      text(PIECE_INFO[r.k].name, r.x + r.w / 2, r.y + lift + 78, 12, 'rgba(255,240,210,0.85)', { bold: true });
      if (over && Mouse.clicked && !this.drag) { Mouse.clicked = false; if (n) { this.sel = r.k; Sound.select(); this.drag = { kind: r.k, fromTray: true, sx: Mouse.x, sy: Mouse.y, moved: false }; } else Sound.deny(); }
      if (over) text(PIECE_INFO[r.k].desc, W / 2, 572, 15, '#fff6dc', { bold: true, glow: '#000', blur: 8 });
    }
    // teclas 1..5
    for (let i = 0; i < rects.length; i++) if (kp('Digit' + (i + 1))) { this.sel = rects[i].k; Sound.select(); }
  },
  input() {
    const cell = this.cellAt(Mouse.x, Mouse.y);
    // arrastar
    if (this.drag) {
      if (Math.hypot(Mouse.x - this.drag.sx, Mouse.y - this.drag.sy) > 8) this.drag.moved = true;
      if (this.drag.moved) { ctx.save(); ctx.globalAlpha = 0.85; drawPiece(this.drag.piece || PIECE_INFO[this.drag.kind].make(), Mouse.x, Mouse.y, this.cs()); ctx.restore(); }
      if (Mouse.released || !Mouse.down) {
        const d = this.drag; this.drag = null;
        if (d.fromTray) { if (d.moved && cell && !this.grid[cell[1]][cell[0]]) this.place(cell[0], cell[1], d.kind); return; }
        if (!d.moved) { this.rotateAt(d.from[0], d.from[1]); return; }
        if (cell && !this.grid[cell[1]][cell[0]]) { this.snapshot(); this.grid[cell[1]][cell[0]] = this.grid[d.from[1]][d.from[0]]; this.grid[d.from[1]][d.from[0]] = null; Sound.place(); this.changed(); }
        else if (!cell) this.removeAt(d.from[0], d.from[1]);
      }
      return;
    }
    if (!cell) return;
    const [x, y] = cell, c = this.grid[y][x];
    if (Mouse.rclicked) { if (c && c.placed) this.removeAt(x, y); return; }
    if (Mouse.clicked) {
      Mouse.clicked = false;
      if (!c) { if (this.sel && this.inv[this.sel]) this.place(x, y, this.sel); else Sound.deny(); }
      else if (c.placed) this.drag = { from: [x, y], piece: c, sx: Mouse.x, sy: Mouse.y, moved: false };
      else if (c.rot) this.rotateAt(x, y);
      else Sound.deny();
    }
    if (c && (c.placed || c.rot)) UI.hot = 'cell';
  },
  drawPanel() {
    const a = Math.min(1, (this.solvedT - 90) / 30);
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(4,6,16,0.45)'; ctx.fillRect(0, 0, W, H);
    const pw = 460, ph = 250, px = W / 2 - pw / 2, py = H / 2 - ph / 2 + (1 - ease.out(a)) * 40;
    rr(px, py, pw, ph, 28); ctx.fillStyle = 'rgba(16,20,40,0.92)'; ctx.fill(); ctx.strokeStyle = hexA(PAL[this.c].acc, 0.7); ctx.lineWidth = 2.5; ctx.stroke();
    const last = this.c === 4 && this.l === 5;
    text(last ? 'A floresta acordou!' : 'Lanternas acesas!', W / 2, py + 58, 34, '#fff6dc', { title: true, glow: PAL[this.c].acc });
    text(this.usedHint ? 'resolvido com uma ajudinha' : 'resolvido sozinho!', W / 2, py + 102, 17, 'rgba(255,240,210,0.75)', { bold: true });
    ctx.restore();
    this.panel = true;
    if (a < 1) return;
    if (button('pmap', px + 40, py + 160, 170, 52, 'Mapa')) Game.go('map');
    if (last) { if (button('pnext', px + pw - 210, py + 160, 170, 52, 'Final ✦') || kp('Enter', 'Space')) { Save.d.ending = true; Save.write(); Game.go('ending'); } }
    else if (button('pnext', px + pw - 210, py + 160, 170, 52, 'Próxima ›') || kp('Enter', 'Space')) {
      let c = this.c, l = this.l + 1; if (l >= 6) { c++; l = 0; }
      const d = { c, l }; if (!Save.d.story[c]) Game.go('story', d); else Game.go('level', d);
    }
  },
};

// ---------------------------------------------------------------- opções
const Options = {
  back: 'title', confirm: false,
  frame() {
    ctx.drawImage(BG.get(Game.ch), 0, 0); ctx.fillStyle = 'rgba(0,0,10,0.55)'; ctx.fillRect(0, 0, W, H); drawFlies(Game.ch, 0.6);
    text('Opções', W / 2, 110, 46, '#fff6dc', { title: true, glow: '#ffd98a' });
    const slider = (id, label, y, v) => {
      text(label, W / 2 - 300, y, 22, '#fff6dc', { align: 'left', bold: true });
      const sx = W / 2 - 40, sw = 340;
      rr(sx, y - 5, sw, 10, 5); ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fill();
      rr(sx, y - 5, sw * v, 10, 5); ctx.fillStyle = '#ffe99a'; ctx.fill();
      ctx.beginPath(); ctx.arc(sx + sw * v, y, 13, 0, TAU); ctx.fillStyle = '#fff6dc'; ctx.fill();
      text(Math.round(v * 100) + '%', sx + sw + 50, y, 18, 'rgba(255,240,210,0.8)', { bold: true });
      const over = Mouse.y > y - 20 && Mouse.y < y + 20 && Mouse.x > sx - 15 && Mouse.x < sx + sw + 15;
      if (over) UI.hot = id;
      if (over && Mouse.down) return clamp((Mouse.x - sx) / sw, 0, 1);
      return v;
    };
    const m = slider('m', 'Música', 230, Save.d.music), s = slider('s', 'Efeitos', 300, Save.d.sfx);
    if (m !== Save.d.music || s !== Save.d.sfx) { Save.d.music = m; Save.d.sfx = s; Sound.setVolumes(m, s); Save.write(); }
    if (button('fs', W / 2 - 150, 370, 300, 52, 'Tela cheia (F11)')) toggleFullscreen();
    if (!this.confirm) { if (button('rst', W / 2 - 150, 440, 300, 52, 'Apagar progresso')) this.confirm = true; }
    else {
      text('Tem certeza? Isso apaga todas as fases resolvidas.', W / 2, 430, 18, '#ffb0b0', { bold: true });
      if (button('rsy', W / 2 - 150, 456, 140, 46, 'Apagar')) { Save.d.done = {}; Save.d.hint = {}; Save.d.story = {}; Save.d.ending = false; Save.write(); this.confirm = false; }
      if (button('rsn', W / 2 + 10, 456, 140, 46, 'Cancelar')) this.confirm = false;
    }
    if (button('back', W / 2 - 110, 560, 220, 52, 'Voltar') || kp('Escape')) { this.confirm = false; Game.go(this.back); }
    text('LUMI • feito por Claude para o Ítalo • música e arte geradas no próprio jogo', W / 2, H - 24, 14, 'rgba(255,240,210,0.4)');
  },
};

// ---------------------------------------------------------------- final
const Ending = {
  frame() {
    const t = Game.sceneT;
    ctx.drawImage(BG.get(4), 0, 0);
    ctx.save(); ctx.globalAlpha = Math.min(0.5, t / 300); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = '#ffd98a'; ctx.fillRect(0, 0, W, H); ctx.restore();
    // campo de lanternas que vão acendendo
    for (let i = 0; i < 30; i++) {
      const x = 80 + hash(i) * (W - 160), y = 380 + hash(i + 40) * 260, on = t > 40 + i * 12;
      const col = COL[[1, 2, 3, 4, 5, 6, 7][i % 7]];
      ctx.save(); ctx.translate(x, y + Math.sin(Game.t * 0.03 + i) * 4);
      drawPiece({ t: 'tgt', need: [1, 2, 3, 4, 5, 6, 7][i % 7] }, 0, 0, 46 + hash(i + 3) * 24, { lit: on, noDots: true });
      ctx.restore();
      if (t === 40 + i * 12) { burst(x, y, 14, col, 3, 70); if (i % 3 === 0) Sound.lantern(i); }
    }
    drawFlies(4, 1.5);
    Lumi.tx = W / 2 + Math.sin(Game.t * 0.02) * 200; Lumi.ty = 190 + Math.cos(Game.t * 0.03) * 20; Lumi.happy(10); Lumi.update(); Lumi.draw(1.5);
    const lines = ['A floresta voltou a brilhar.', 'Cada lanterna acesa por você.', 'Obrigada por jogar, de coração. ✦'];
    lines.forEach((ln, i) => text(ln, W / 2, 80 + i * 44, i === 2 ? 26 : 30, '#fff6dc', { title: i < 2, glow: '#ffd98a', alpha: clamp((t - 60 - i * 90) / 60, 0, 1) }));
    updParts();
    if (t > 380 && (button('back', W / 2 - 110, 650, 220, 50, 'Voltar ao mapa') || kp('Enter', 'Escape'))) Game.go('map');
  },
};

// ---------------------------------------------------------------- início
resize();
Sound.musicVol = Save.d.music; Sound.sfxVol = Save.d.sfx;
document.fonts.load('40px Quicksand').then(() => document.fonts.load('40px Comfortaa')).finally(() => { BG.cache = {}; });
Game.doGo('title');
function loop() { Game.frame(); requestAnimationFrame(loop); }
requestAnimationFrame(loop);
window.__lumi = { Game, Level, Save, LEVELS };

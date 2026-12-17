'use strict';
// ============================================================================
// Efeitos: partículas, tremor, filtro de filme antigo, transição em íris
// ============================================================================
const FX = {
  parts: [],
  shakeAmt: 0, shakeX: 0, shakeY: 0,
  hitstop: 0,
  flashA: 0, flashCol: '#fff',
  shake(a) { if (!Save.data.settings.shake) a *= 0.25; this.shakeAmt = Math.max(this.shakeAmt, a); },
  flash(a, col) { this.flashA = Math.max(this.flashA, a); this.flashCol = col || '#fff'; },
  add(p) {
    p.life = p.life || 30; p.max = p.life; p.vx = p.vx || 0; p.vy = p.vy || 0; p.g = p.g || 0;
    p.rot = p.rot || 0; p.vr = p.vr || 0; p.size = p.size || 8; p.drag = p.drag == null ? 0.98 : p.drag;
    this.parts.push(p); if (this.parts.length > 700) this.parts.shift();
    return p;
  },
  burst(x, y, n, o) {
    o = o || {};
    for (let i = 0; i < n; i++) {
      const a = o.angle != null ? o.angle + rand(-(o.spread || 0.6), o.spread || 0.6) : rand(0, TAU);
      const s = rand(o.min || 2, o.max || 7);
      this.add({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: randi(o.life0 || 18, o.life1 || 34), size: rand(o.s0 || 4, o.s1 || 10), type: o.type || 'spark', col: o.col || PAL.cream, g: o.g || 0, vr: rand(-0.2, 0.2), drag: o.drag });
    }
  },
  dust(x, y, n, dir) {
    for (let i = 0; i < (n || 5); i++) this.add({ x: x + rand(-10, 10), y: y - rand(0, 6), vx: (dir || rand(-1, 1)) * rand(0.5, 2.5), vy: -rand(0.3, 1.6), life: randi(16, 30), size: rand(7, 14), type: 'puff', col: PAL.cream, drag: 0.94 });
  },
  ring(x, y, r, col, life, w) { this.add({ x, y, life: life || 16, size: r, type: 'ring', col: col || PAL.cream, w: w || 6 }); },
  pop(x, y, col) {
    this.ring(x, y, 26, col || PAL.cream, 12, 5);
    this.burst(x, y, 6, { type: 'spark', col: col || PAL.cream, min: 3, max: 6, life0: 8, life1: 14, s0: 3, s1: 6 });
  },
  boom(x, y, s) {
    s = s || 1;
    this.shake(8 * s);
    this.add({ x, y, life: 20, size: 60 * s, type: 'boom', col: PAL.yellow });
    for (let i = 0; i < 9 * s; i++) this.add({ x: x + rand(-20, 20) * s, y: y + rand(-20, 20) * s, vx: rand(-4, 4) * s, vy: rand(-5, 1) * s, life: randi(25, 45), size: rand(14, 30) * s, type: 'puff', col: i % 3 ? PAL.cream : PAL.lightgrey, drag: 0.92 });
    this.burst(x, y, 8 * s, { type: 'star', col: PAL.yellow, min: 4, max: 10, g: 0.2, life0: 20, life1: 40, s0: 6, s1: 12 });
  },
  textPop(x, y, str, col, size) { this.add({ x, y, vy: -1.2, life: 50, size: size || 34, type: 'text', str, col: col || PAL.yellow, drag: 0.96 }); },
  update() {
    if (this.shakeAmt > 0.1) {
      this.shakeX = rand(-1, 1) * this.shakeAmt; this.shakeY = rand(-1, 1) * this.shakeAmt; this.shakeAmt *= 0.86;
    } else { this.shakeAmt = 0; this.shakeX = this.shakeY = 0; }
    this.flashA *= 0.82;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const p = this.parts[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.g; p.vx *= p.drag; p.vy *= p.drag; p.rot += p.vr;
      if (--p.life <= 0) this.parts.splice(i, 1);
    }
  },
  draw(layer) {
    for (const p of this.parts) {
      if ((p.layer || 0) !== (layer || 0)) continue;
      const t = p.life / p.max;
      ctx.save();
      switch (p.type) {
        case 'spark':
          ctx.globalAlpha = Math.min(1, t * 1.6);
          D.circle(p.x, p.y, p.size * t, p.col, 2.5); break;
        case 'star':
          ctx.globalAlpha = Math.min(1, t * 2);
          D.star(p.x, p.y, p.size * (0.5 + t * 0.5), p.col, p.rot); break;
        case 'puff':
          ctx.globalAlpha = Math.min(1, t * 1.8);
          D.puff(p.x, p.y, p.size * (1.25 - t * 0.5), p.col, 2); break;
        case 'ring':
          ctx.globalAlpha = t;
          ctx.beginPath(); ctx.arc(p.x, p.y, p.size * (1.6 - t), 0, TAU);
          ctx.strokeStyle = PAL.ink; ctx.lineWidth = p.w + 4; ctx.stroke();
          ctx.strokeStyle = p.col; ctx.lineWidth = p.w; ctx.stroke(); break;
        case 'boom': {
          const k = 1 - t;
          ctx.globalAlpha = Math.min(1, t * 2);
          ctx.translate(p.x, p.y); ctx.rotate(k * 0.6);
          ctx.beginPath();
          for (let i = 0; i < 16; i++) { const a = (i / 16) * TAU, r = (i % 2 ? 0.55 : 1) * p.size * (0.5 + k); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
          ctx.closePath(); D.fs(p.col, 4);
          D.circle(0, 0, p.size * 0.35 * (0.5 + k), PAL.white, 3); break;
        }
        case 'text':
          ctx.globalAlpha = Math.min(1, t * 2.5);
          D.text(p.str, p.x, p.y, p.size, p.col); break;
        case 'paper':
          ctx.globalAlpha = Math.min(1, t * 2);
          ctx.translate(p.x, p.y); ctx.rotate(p.rot);
          D.rrect(-p.size / 2, -p.size * 0.65, p.size, p.size * 1.3, 2, PAL.white, 2); break;
        case 'bit':
          ctx.globalAlpha = Math.min(1, t * 2);
          D.text(p.str || (Math.random() < 0.5 ? '0' : '1'), p.x, p.y, p.size, p.col || PAL.green, { outline: 3 }); break;
        case 'line':
          ctx.globalAlpha = t * 0.8;
          D.line(p.x, p.y, p.x - p.vx * 4, p.y - p.vy * 4, p.size, p.col); break;
      }
      ctx.restore();
    }
  },
  clear() { this.parts.length = 0; this.shakeAmt = 0; this.flashA = 0; this.hitstop = 0; },
};

// ---------------------------------------------------------------- filtro de filme
const Film = {
  grains: [], vign: null, t: 0, scratches: [], specks: [], flick: 0,
  init() {
    for (let k = 0; k < 4; k++) {
      const c = document.createElement('canvas'); c.width = 640; c.height = 360;
      const g = c.getContext('2d'); const img = g.createImageData(640, 360);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.random() * 255;
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = Math.random() < 0.5 ? 40 : 0;
      }
      g.putImageData(img, 0, 0); this.grains.push(c);
    }
    const v = document.createElement('canvas'); v.width = W; v.height = H;
    const vg = v.getContext('2d');
    const grd = vg.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
    grd.addColorStop(0, 'rgba(40,24,10,0)'); grd.addColorStop(0.7, 'rgba(40,24,10,0.25)'); grd.addColorStop(1, 'rgba(25,14,6,0.75)');
    vg.fillStyle = grd; vg.fillRect(0, 0, W, H);
    this.vign = v;
  },
  update() {
    this.t++;
    if (Math.random() < 0.04) this.scratches.push({ x: rand(0, W), life: randi(4, 18), w: rand(1, 2.5), a: rand(0.15, 0.4) });
    for (let i = this.scratches.length - 1; i >= 0; i--) { const s = this.scratches[i]; s.x += rand(-2, 2); if (--s.life <= 0) this.scratches.splice(i, 1); }
    if (Math.random() < 0.08) this.specks.push({ x: rand(0, W), y: rand(0, H), r: rand(1.5, 5), life: randi(1, 4) });
    for (let i = this.specks.length - 1; i >= 0; i--) if (--this.specks[i].life <= 0) this.specks.splice(i, 1);
    this.flick = rand(-0.025, 0.025);
  },
  draw() {
    const on = Save.data.settings.film;
    ctx.save();
    // tom sépia quente
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = '#f4e3c3'; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over';
    if (on) {
      ctx.globalAlpha = 0.5;
      ctx.drawImage(this.grains[this.t % 4], rand(-20, 0), rand(-20, 0), W + 20, H + 20);
      ctx.globalAlpha = 1;
      for (const s of this.scratches) { ctx.fillStyle = `rgba(30,20,10,${s.a})`; ctx.fillRect(s.x, 0, s.w, H); }
      ctx.fillStyle = 'rgba(25,15,8,0.6)';
      for (const s of this.specks) { ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, TAU); ctx.fill(); }
      // tremulação de brilho
      if (this.flick > 0) { ctx.fillStyle = `rgba(255,245,225,${this.flick})`; ctx.fillRect(0, 0, W, H); }
      else { ctx.fillStyle = `rgba(20,10,0,${-this.flick})`; ctx.fillRect(0, 0, W, H); }
    }
    ctx.drawImage(this.vign, 0, 0);
    ctx.restore();
  },
};

// ---------------------------------------------------------------- transição em íris
const Iris = {
  state: 'idle', t: 0, dur: 28, cb: null, cx: W / 2, cy: H / 2,
  close(cb, cx, cy) { this.state = 'closing'; this.t = 0; this.cb = cb; this.cx = cx || W / 2; this.cy = cy || H / 2; },
  open() { this.state = 'opening'; this.t = 0; },
  busy() { return this.state === 'closing'; },
  update() {
    if (this.state === 'closing') {
      if (++this.t >= this.dur) { this.state = 'black'; this.t = 0; const cb = this.cb; this.cb = null; if (cb) cb(); if (this.state === 'black') this.open(); }
    } else if (this.state === 'opening') {
      if (++this.t >= this.dur) this.state = 'idle';
    }
  },
  draw() {
    if (this.state === 'idle') return;
    let k;
    if (this.state === 'closing') k = 1 - easeIn(this.t / this.dur);
    else if (this.state === 'opening') k = easeOut(this.t / this.dur);
    else k = 0;
    const R = Math.hypot(W, H) * k;
    ctx.save();
    ctx.fillStyle = '#0d0905';
    ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.arc(this.cx, this.cy, Math.max(0, R), 0, TAU, true); ctx.fill('evenodd');
    ctx.restore();
  },
};

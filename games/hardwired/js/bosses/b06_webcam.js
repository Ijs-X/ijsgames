'use strict';
// ============================================================================
// CHEFÃO 6 — WEBCAM ESPIÃ (Monitor)
// ============================================================================
function segHitsRect(x1, y1, x2, y2, rad, r) {
  const L = Math.hypot(x2 - x1, y2 - y1), n = Math.max(2, Math.ceil(L / 14));
  for (let i = 0; i <= n; i++) { const k = i / n; if (circleRect(x1 + (x2 - x1) * k, y1 + (y2 - y1) * k, rad, r)) return true; }
  return false;
}

class WebcamBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 2100, x: W - 330, y: 230, phaseAt: [0.66, 0.33], transLen: 110 });
    this.lid = 0; this.pupil = 1; this.lx = 0; this.ly = 0; this.led = 0; this.S = 1; this.tx = this.x; this.ty = this.y; this.shy = 0;
  }
  get R() { return 120 * this.S; }
  boxes() { const R = this.R; return [{ box: { x: this.x - R, y: this.y - R * 0.8, w: R * 2, h: R * 1.6 } }]; }
  harmBoxes() { const R = this.R * 0.85; return [{ x: this.x - R, y: this.y - R * 0.7, w: R * 2, h: R * 1.4 }]; }
  intro() { this.lid = this.introT < 30 ? 1 - this.introT / 30 : 0; if (this.introT === 30) FX.textPop(this.x, this.y - 170, 'SORRIA! VOCÊ ESTÁ SENDO FILMADO!', PAL.cream, 26); }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 170, 'MODO VIGILÂNCIA!', PAL.red, 38);
    if (n === 2) { FX.textPop(this.x, this.y - 170, 'ZOOM MÁXIMO!', PAL.red, 40); }
  }
  transUpdate() {
    this.lid = Math.abs(Math.sin(this.trans * 0.2)) * 0.8;
    if (this.phase === 2) { this.S = lerp(this.S, 1.35, 0.04); this.tx = W / 2 + 160; this.ty = 250; }
    this.x = lerp(this.x, this.tx, 0.05); this.y = lerp(this.y, this.ty, 0.05);
  }
  look(px, py) { const a = angTo(this.x, this.y, px, py); this.lx = lerp(this.lx, Math.cos(a), 0.15); this.ly = lerp(this.ly, Math.sin(a), 0.15); }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.look(p.x, p.y - 40); this.lid = lerp(this.lid, 0, 0.2); this.led = Math.floor(this.t / 20) % 2;
    if (this.phase === 2) { this.S = lerp(this.S, 1.35, 0.04); this.tx = W / 2 + 160; this.ty = 250; }
    this.x = lerp(this.x, this.tx, 0.03); this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.04) * 14, 0.05);
    if (s === 'idle') {
      if (t === 1 && this.phase < 2) { this.tx = rand(W - 420, W - 220); this.ty = rand(190, 260); }
      if (t > (this.phase === 2 ? 30 : 50)) {
        const opts = this.phase === 0 ? ['snap', 'beam', 'pixels'] : this.phase === 1 ? ['snap', 'drones', 'beam', 'pixels'] : ['bounce', 'photos', 'snap', 'beam'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'snap') {
      // mira de câmera persegue e tira foto
      if (t === 1) {
        this.frames = this.players().map((pl, i) => ({ x: pl.x, y: pl.y - 40, pl, lock: 0 }));
        if (this.phase === 2) this.frames.push({ x: rand(200, W - 200), y: FLOOR - 120, pl: null, lock: 0 });
        SFX.tick();
      }
      const follow = this.phase === 2 ? 50 : 70;
      for (const f of this.frames) {
        if (t < follow && f.pl) { f.x = lerp(f.x, f.pl.x, 0.09); f.y = lerp(f.y, f.pl.y - 40, 0.09); }
        if (t === follow) SFX.charge();
      }
      if (t === follow + 22) {
        SFX.bell(); FX.flash(0.7, '#fff'); this.lid = 0.3;
        for (const f of this.frames) {
          const box = { x: f.x - 85, y: f.y - 85, w: 170, h: 170 };
          for (const pl of this.players()) if (rectHit(box, pl.hurtbox)) pl.hurt(this.arena);
          FX.textPop(f.x, f.y - 100, 'CLICK!', PAL.cream, 30);
        }
      }
      if (t > follow + 40) { this.frames = null; this.go('idle'); }
    } else if (s === 'beam') {
      // laser do olho: aviso fino, depois varre
      if (t === 1) { this.beamA = angTo(this.x, this.y, p.x, p.y - 30); this.beamDir = p.x < this.x ? 1 : -1; SFX.charge(); }
      if (t < 50) { this.beamA = lerp(this.beamA, angTo(this.x, this.y, p.x, p.y - 30), 0.06); }
      if (t === 50) SFX.laser();
      if (t >= 50 && t < 110) {
        this.beamA += 0.012 * this.beamDir * (this.phase ? 1.4 : 1);
        const ex = this.x + Math.cos(this.beamA) * 1600, ey = this.y + Math.sin(this.beamA) * 1600;
        for (const pl of this.players()) if (segHitsRect(this.x, this.y, ex, ey, 14, pl.hurtbox)) pl.hurt(this.arena);
        if (t % 3 === 0) { const k = (FLOOR - this.y) / Math.max(0.01, Math.sin(this.beamA)); if (k > 0) FX.add({ x: this.x + Math.cos(this.beamA) * k, y: FLOOR - 4, vx: rand(-2, 2), vy: -rand(2, 5), g: 0.3, life: 18, size: 6, type: 'spark', col: PAL.yellow }); }
      }
      if (t > 120) this.go('idle');
    } else if (s === 'pixels') {
      // blocos de pixel que se dividem ao bater no chão
      if (t % 26 === 6 && t < 100) {
        SFX.pop();
        const a = angTo(this.x, this.y, p.x + rand(-100, 100), FLOOR) ;
        this.pixel(this.x + this.lx * 60, this.y + this.ly * 60, Math.cos(a) * 6, Math.sin(a) * 6 - 4, 28, 1);
      }
      if (t > 140) this.go('idle');
    } else if (s === 'drones') {
      if (t % 30 === 1 && t < 70) this.drone();
      if (t > 100) this.go('idle');
    } else if (s === 'bounce') {
      // raios de luz que ricocheteiam
      if (t % 30 === 1 && t < 100) {
        SFX.laser();
        const a = angTo(this.x, this.y, p.x, p.y - 40) + rand(-0.3, 0.3);
        this.shoot({ x: this.x, y: this.y, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, r: 13, life: 300, bounces: 3, trail: [], parry: Math.random() < 0.25,
          upd: (h) => { h.trail.push([h.x, h.y]); if (h.trail.length > 10) h.trail.shift(); if ((h.x < 15 && h.vx < 0) || (h.x > W - 15 && h.vx > 0)) { h.vx *= -1; if (h.bounces-- <= 0) h.kill(this.arena, false); } if ((h.y > FLOOR - 13 && h.vy > 0) || (h.y < 15 && h.vy < 0)) { h.vy *= -1; if (h.bounces-- <= 0) h.kill(this.arena, false); } },
          drawFn: (h) => { ctx.lineCap = 'round'; ctx.beginPath(); h.trail.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.strokeStyle = h.parry ? PAL.pink : PAL.yellow; ctx.lineWidth = 10; ctx.globalAlpha = 0.6; ctx.stroke(); ctx.globalAlpha = 1; D.circle(h.x, h.y, h.r, h.parry ? PAL.pink : PAL.white, 3); } });
      }
      if (t > 130) this.go('idle');
    } else if (s === 'photos') {
      // polaroides girando em leque
      if (t % 20 === 5 && t < 100) {
        SFX.paper();
        const a0 = angTo(this.x, this.y, p.x, p.y - 40);
        for (let k = -1; k <= 1; k++) {
          const a = a0 + k * 0.28;
          this.shoot({ x: this.x, y: this.y, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, r: 18, life: 260, spin: 0.2, parry: k === 0 && Math.random() < 0.3,
            drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); D.rrect(-18, -22, 36, 44, 3, h.parry ? PAL.pink : PAL.white, 3); D.rrect(-13, -17, 26, 26, 2, '#3b4a5a', 2); D.circle(0, -4, 5, PAL.yellow, 0); } });
        }
      }
      if (t > 130) this.go('idle');
    }
  }
  pixel(x, y, vx, vy, size, gen) {
    this.shoot({ x, y, vx, vy, grav: 0.3, r: size / 2, life: 300, parry: gen === 1 && Math.random() < 0.2,
      boxFn: (h) => ({ x: h.x - size / 2, y: h.y - size / 2, w: size, h: size }),
      upd: (h) => { if (h.y > FLOOR - size / 2) { h.kill(this.arena, true); if (gen < 2) for (const d of [-1, 1]) this.pixel(h.x, FLOOR - size, d * rand(2.5, 4.5), -rand(7, 10), size * 0.6, gen + 1); else FX.pop(h.x, h.y, PAL.green); } },
      drawFn: (h) => { const c = h.parry ? PAL.pink : ['#5fbf5f', '#5f9fdf', '#df5f5f'][gen % 3]; D.rrect(h.x - size / 2, h.y - size / 2, size, size, 2, c, 3); ctx.fillStyle = 'rgba(255,255,255,0.4)'; ctx.fillRect(h.x - size / 2 + 3, h.y - size / 2 + 3, size * 0.3, size * 0.3); } });
  }
  drone() {
    SFX.boing();
    const side = Math.random() < 0.5 ? -1 : 1;
    this.shoot({ x: this.x, y: this.y, life: 700, r: 22, shootable: true, target: true, hp: 14, ang: rand(0, TAU), orbit: rand(260, 380), side,
      boxFn: (h) => ({ x: h.x - 22, y: h.y - 22, w: 44, h: 44 }),
      upd: (h) => {
        h.ang += 0.018 * h.side; const cx = W / 2 - 100, cy = 260;
        h.x = lerp(h.x, cx + Math.cos(h.ang) * h.orbit, 0.05); h.y = lerp(h.y, cy + Math.sin(h.ang) * 140, 0.05);
        if (h.t % 90 === 60) { const q = this.nearest(h.x, h.y); const a = angTo(h.x, h.y, q.x, q.y - 40); SFX.zap(); this.shoot({ x: h.x, y: h.y, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, r: 10, life: 200, parry: Math.random() < 0.25, drawFn: BULLETS.orb(PAL.red) }); }
      },
      drawFn: (h) => { const q = this.target(); const a = angTo(h.x, h.y, q.x, q.y); D.circle(h.x, h.y, 22, h.flash > 0 ? PAL.yellow : PAL.white, 4); D.circle(h.x + Math.cos(a) * 8, h.y + Math.sin(a) * 8, 9, '#3b4a5a', 3); D.circle(h.x + Math.cos(a) * 8, h.y + Math.sin(a) * 8, 4, PAL.ink, 0); D.line(h.x - 30, h.y - 14 + Math.sin(h.t) * 4, h.x - 18, h.y - 6, 3); D.line(h.x + 30, h.y - 14 - Math.sin(h.t) * 4, h.x + 18, h.y - 6, 3); if (h.flash > 0) h.flash--; },
      onDeath: (h, a, q) => { if (!q) { FX.boom(h.x, h.y, 0.5); SFX.explode(false); } } });
  }
  draw() {
    const t = this.t, R = this.R, S = this.S;
    ctx.save();
    // suporte preso na borda do monitor (de cima)
    D.rrect(this.x - 30 * S, -20, 60 * S, this.y - R * 0.6 + 20, 10, '#3d3d3d', 5);
    ctx.translate(this.x, this.y);
    ctx.rotate(Math.sin(t * 0.03) * 0.04);
    // corpo da webcam (cápsula)
    D.rrect(-R * 1.05, -R * 0.75, R * 2.1, R * 1.5, R * 0.7, '#2e2e33', 6);
    D.rrect(-R * 1.05 + 10, -R * 0.75 + 8, R * 2.1 - 20, R * 0.4, R * 0.25, 'rgba(255,255,255,0.12)', 0);
    // LED
    D.circle(R * 0.75, -R * 0.45, 10 * S, this.led || this.state === 'snap' ? '#ff4040' : '#6a1a1a', 3);
    // lente = olho
    D.circle(0, 0, R * 0.62, '#585e66', 5);
    D.circle(0, 0, R * 0.5, PAL.white, 4);
    const ix = this.lx * R * 0.18, iy = this.ly * R * 0.14;
    D.circle(ix, iy, R * 0.3, this.phase === 2 ? '#a23a3a' : '#3b6aa0', 4);
    D.circle(ix, iy, R * 0.15 * this.pupil, PAL.ink, 0);
    D.shine(ix - R * 0.12, iy - R * 0.12, R * 0.07);
    // pálpebra
    if (this.lid > 0.02) {
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, R * 0.5, 0, TAU); ctx.clip();
      ctx.fillStyle = '#4a4a52'; ctx.fillRect(-R * 0.6, -R * 0.6, R * 1.2, R * 1.2 * this.lid); ctx.restore();
    }
    // sobrancelha zangada
    D.line(-R * 0.55, -R * 0.62 - (this.phase ? 10 : 0), R * 0.4, -R * 0.78, 9);
    // luvas segurando a câmera
    D.glove(-R * 1.15, R * 0.2, 1.8 * S, Math.PI - 0.4, true);
    D.glove(R * 1.15, R * 0.2, 1.8 * S, 0.4, true);
    ctx.restore();
  }
  drawFront() {
    // laser e miras por cima de tudo
    if (this.state === 'beam' && this.st > 0) {
      const a = this.beamA, on = this.st >= 50 && this.st < 110;
      const ex = this.x + Math.cos(a) * 1600, ey = this.y + Math.sin(a) * 1600;
      ctx.save(); if (!on) { ctx.globalAlpha = 0.5; ctx.setLineDash([12, 10]); }
      D.line(this.x, this.y, ex, ey, on ? 26 : 3, PAL.red);
      if (on) D.line(this.x, this.y, ex, ey, 10, PAL.white);
      ctx.restore();
    }
    if (this.state === 'snap' && this.frames) {
      const follow = this.phase === 2 ? 50 : 70;
      for (const f of this.frames) {
        const locked = this.st >= follow, col = locked ? PAL.red : PAL.cream;
        ctx.save(); ctx.translate(f.x, f.y);
        const s = locked ? 1 - Math.min(0.12, (this.st - follow) / 150) : 1;
        ctx.scale(s, s);
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.beginPath(); ctx.moveTo(sx * 85, sy * 50); ctx.lineTo(sx * 85, sy * 85); ctx.lineTo(sx * 50, sy * 85); ctx.lineWidth = 12; ctx.strokeStyle = PAL.ink; ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = col; ctx.stroke(); }
        D.circle(0, 0, 6, col, 3);
        if (locked && this.st % 10 < 5) D.text('REC', 50, -100, 22, PAL.red, { outline: 5 });
        ctx.restore();
      }
    }
  }
}

BOSSES.push({
  id: 'webcam', order: 6, name: 'WEBCAM ESPIÃ', short: 'Webcam', area: 'Monitor', title: '"Eu vejo tudo... TUDO!"', par: 135,
  song: { name: 'b6', bpm: 150, key: 4, swing: 0.62, seed: 606, lead: 'organ', mood: 'spooky', prog: [[0, 'm'], [1, 'maj7'], [0, 'm'], [7, '7'], [5, 'm'], [1, 'maj7'], [7, '7'], [7, 'aug']] },
  create: (a) => new WebcamBoss(a),
  platforms: () => [{ x: 160, y: 470, w: 170, col: '#8b8f96' }, { x: 470, y: 400, w: 150, col: '#8b8f96' }],
  makeBg() {
    return BossKit.cache(() => {
      // tela do monitor com área de trabalho embaçada e moldura
      ctx.fillStyle = '#5b6c7a'; ctx.fillRect(0, 0, W, H);
      const g = ctx.createRadialGradient(W / 2, 300, 50, W / 2, 300, 800); g.addColorStop(0, '#8fb0c4'); g.addColorStop(1, '#40505e');
      ctx.fillStyle = g; ctx.fillRect(30, 30, W - 60, FLOOR - 30);
      ctx.save(); ctx.globalAlpha = 0.15; for (let y = 30; y < FLOOR; y += 6) { ctx.fillStyle = '#000'; ctx.fillRect(30, y, W - 60, 2); } ctx.restore();
      ctx.save(); ctx.globalAlpha = 0.35; for (let i = 0; i < 6; i++) D.rrect(70, 70 + i * 90, 70, 60, 8, '#d0e0e8', 3); ctx.restore();
      D.rrect(14, 14, W - 28, FLOOR - 10, 26, null, 30);
      ctx.strokeStyle = '#2e2e33'; ctx.lineWidth = 24; ctx.strokeRect(18, 18, W - 36, FLOOR - 18);
      // chão: base/teclado do notebook
      ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, FLOOR, W, H - FLOOR); D.line(0, FLOOR, W, FLOOR, 7);
      for (let i = 0; i < 20; i++) D.rrect(14 + i * 63, FLOOR + 20, 54, 34, 6, '#c7ccd2', 3);
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.42, s * 0.42);
    D.rrect(-130, -90, 260, 180, 80, '#2e2e33', 9); D.circle(0, 0, 74, '#585e66', 8); D.circle(0, 0, 60, PAL.white, 7);
    D.circle(Math.sin(t * 0.05) * 18, 0, 34, '#3b6aa0', 7); D.circle(Math.sin(t * 0.05) * 18, 0, 17, PAL.ink, 0); D.circle(90, -55, 12, '#ff4040', 5);
    ctx.restore();
  },
});

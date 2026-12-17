'use strict';
// ============================================================================
// CHEFÃO 4 — VENTOINHA FURACÃO (Gabinete)
// ============================================================================
class VentoinhaBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 2000, x: W - 210, y: 330, phaseAt: [0.66, 0.33], transLen: 110 });
    this.ang = 0; this.spd = 0.12; this.heat = 0; this.mouth = 0.2; this.blowing = 0; this.free = false; this.vx = 0; this.vy = 0; this.R = 150; this.cheeks = 0;
  }
  boxes() { return [{ box: { x: this.x - this.R * 0.75, y: this.y - this.R * 0.75, w: this.R * 1.5, h: this.R * 1.5 } }]; }
  harmBoxes() { const r = this.R * 0.8; return [{ x: this.x - r, y: this.y - r, w: r * 2, h: r * 2 }]; }
  intro() { this.spd = lerp(this.spd, 0.3, 0.02); this.ang += this.spd; if (this.introT === 20) FX.textPop(this.x, this.y - 200, 'VRUUUUUM!', PAL.cream, 40); }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 210, 'SUPERAQUECENDO!', PAL.red, 38);
    if (n === 2) { FX.textPop(this.x, this.y - 210, 'SOLTEI O PARAFUSO!', PAL.red, 38); this.free = true; this.vx = -7; this.vy = -6; }
  }
  transUpdate() {
    this.spd = lerp(this.spd, 0.6, 0.05); this.ang += this.spd; this.cheeks = 1;
    if (this.phase === 1) this.heat = Math.min(1, this.heat + 0.012);
    if (this.phase === 2) { this.R = lerp(this.R, 110, 0.05); if (this.trans % 4 === 0) FX.burst(this.x + rand(-100, 100), this.y + rand(-100, 100), 2, { type: 'spark', col: PAL.yellow }); }
  }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.ang += this.spd; this.mouth = lerp(this.mouth, 0.2, 0.1); this.cheeks = lerp(this.cheeks, 0, 0.05);
    if (this.phase >= 1) this.heat = Math.min(1, this.heat + 0.01);
    if (this.free) this.R = lerp(this.R, 110, 0.05);
    this.y = this.free ? this.y : 330 + Math.sin(this.t * 0.03) * 8;
    if (this.free) { this.freeThink(p); return; }
    if (s === 'idle') {
      this.spd = lerp(this.spd, 0.15, 0.05);
      if (t > 55) {
        const opts = this.phase === 0 ? ['wind', 'blades', 'dust'] : ['wind', 'vents', 'blades', 'flame'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'wind') {
      // sopra todo mundo pra esquerda + bolas de poeira
      this.spd = lerp(this.spd, 0.7, 0.08); this.cheeks = 1; this.blowing = 1;
      if (t > 20 && t < 190) {
        for (const pl of this.arena.players) if (!pl.dead) pl.wind = -1.0 - this.phase * 0.2;
        if (t % 3 === 0) FX.add({ x: this.x - 140, y: rand(80, FLOOR - 10), vx: -rand(14, 22), life: 60, size: 3, type: 'line', col: PAL.cream, drag: 1 });
        if (t % 28 === 0) this.dustBall(rand(FLOOR - 200, FLOOR - 25));
      }
      if (t > 200) { this.blowing = 0; this.go('idle'); }
    } else if (s === 'dust') {
      if (t % 18 === 4 && t < 110) this.dustBall(choose([FLOOR - 24, FLOOR - 24, FLOOR - 110, FLOOR - 180]));
      if (t > 140) this.go('idle');
    } else if (s === 'blades') {
      // pás se soltam como bumerangues
      if (t === 10 || t === 60 || (this.phase && t === 110)) {
        SFX.whistle(); this.mouth = 0.9;
        const low = Math.random() < 0.5;
        const ty = low ? FLOOR - 40 : FLOOR - 140;
        this.shoot({ x: this.x, y: this.y, vx: -14, vy: (ty - this.y) / 30, r: 34, life: 260, spin: 0.4, parry: Math.random() < 0.25,
          upd: (h) => { if (h.t === 30) h.vy = 0; h.vx += 0.2; if (h.t > 60 && h.x > this.x - 40) h.kill(this.arena, true); },
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); for (let k = 0; k < 2; k++) { ctx.rotate(Math.PI); ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(10, -30, 40, -10); ctx.quadraticCurveTo(20, 6, 0, 0); D.fs(h.parry ? PAL.pink : '#7a8a96', 3); } D.circle(0, 0, 7, PAL.ink, 0); } });
      }
      if (t > 160) this.go('idle');
    } else if (s === 'vents') {
      // saídas de ar quente no chão (aviso antes)
      if (t === 1) { this.ventX = []; const safe = randi(0, 4); for (let i = 0; i < 5; i++) if (i !== safe) this.ventX.push(110 + i * 190); SFX.charge(); }
      if (t === 50) for (const vx of this.ventX) {
        this.shoot({ x: vx, y: FLOOR, life: 70, r: 30, offscreenKill: false,
          boxFn: (h) => ({ x: h.x - 34, y: FLOOR - 230 * Math.min(1, h.t / 8), w: 68, h: 230 * Math.min(1, h.t / 8) }),
          drawFn: (h) => { const k = Math.min(1, h.t / 8) * Math.min(1, h.life / 10); for (let i = 0; i < 6; i++) D.puff(h.x + Math.sin(h.t * 0.4 + i) * 8, FLOOR - i * 38 * k - 10, 30 - i * 2, i % 2 ? PAL.orange : PAL.yellow, 2); } });
        SFX.explode(false);
      }
      if (t > 140) this.go('idle');
    } else if (s === 'flame') {
      // ar quente em rajadas diagonais
      if (t % 14 === 5 && t < 100) {
        const a = angTo(this.x, this.y, p.x, p.y - 40) + rand(-0.25, 0.25);
        this.shoot({ x: this.x - 100, y: this.y, vx: Math.cos(a) * 7.5, vy: Math.sin(a) * 7.5, r: 16, life: 200, parry: Math.random() < 0.15,
          drawFn: (h) => { D.puff(h.x, h.y, h.r, h.parry ? PAL.pink : PAL.orange, 2); D.circle(h.x, h.y, h.r * 0.4, PAL.yellow, 0); } });
        SFX.zap();
      }
      if (t > 130) this.go('idle');
    }
  }
  dustBall(y) {
    this.shoot({ x: this.x - 120, y, vx: -6 - Math.random() * 2, r: 22, life: 400, shootable: true, hp: 6, parry: Math.random() < 0.2, spin: -0.1,
      drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.beginPath(); for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = h.r * (i % 2 ? 0.75 : 1.1); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); D.fs(h.parry ? PAL.pink : '#a79f91', 3); D.pieEye(-6, -3, 5, 6, -1, 0, 0); D.pieEye(6, -3, 5, 6, -1, 0, 0); } });
  }
  freeThink(p) {
    const s = this.state, t = this.st;
    // fase 3: serra solta quicando pela arena
    if (s === 'idle' || s === 'bounce') {
      if (this.state === 'idle') this.go('bounce');
      this.spd = 0.55;
      this.vy += 0.42; this.x += this.vx; this.y += this.vy;
      const r = this.R * 0.85;
      if (this.y > FLOOR - r) { this.y = FLOOR - r; this.vy = -rand(13, 17); SFX.thud(); FX.shake(5); FX.dust(this.x, FLOOR, 5); }
      if (this.x < r) { this.x = r; this.vx = Math.abs(this.vx); } if (this.x > W - r) { this.x = W - r; this.vx = -Math.abs(this.vx); }
      if (this.vy < 0 && this.vy > -1 && t % 2 === 0) {
        // no topo do quique: rajada radial
        for (let k = 0; k < 8; k++) { const a = k / 8 * TAU + this.ang; this.shoot({ x: this.x, y: this.y, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, r: 11, life: 200, parry: k === 0 && Math.random() < 0.5, drawFn: BULLETS.orb('#d9a441') }); }
        SFX.zap();
      }
      if (t > 260) this.go('hover');
    } else if (s === 'hover') {
      // pausa no alto e mira um mergulho
      this.x = lerp(this.x, W / 2, 0.04); this.y = lerp(this.y, 170, 0.05); this.vx = 0; this.vy = 0;
      if (t === 40) { this.diveT = { x: p.x, y: FLOOR - this.R * 0.85 }; SFX.charge(); }
      if (t > 70) {
        this.x = lerp(this.x, this.diveT.x, 0.12); this.y = lerp(this.y, this.diveT.y, 0.12);
        if (t === 92) { SFX.thud(); FX.shake(14); BossKit.shockwave(this.arena, this.x - 90, -1, 9); BossKit.shockwave(this.arena, this.x + 90, 1, 9); this.vx = this.x < W / 2 ? 7 : -7; this.vy = -14; this.go('bounce'); }
      }
    }
  }
  draw() {
    const t = this.t, R = this.R;
    ctx.save();
    if (!this.free) {
      // suporte/parafusos no gabinete
      D.rrect(this.x - R - 20, this.y - R - 20, R * 2 + 40, R * 2 + 40, 24, '#4c5560', 6);
      for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) D.circle(this.x + sx * (R + 2), this.y + sy * (R + 2), 9, PAL.lightgrey, 3);
    } else D.shadow(this.x, FLOOR + 4, R * (1 - (FLOOR - this.y) / 900), 0.3);
    ctx.translate(this.x, this.y);
    // aro
    const hot = this.heat;
    D.circle(0, 0, R, hot > 0 ? `rgb(${120 + hot * 100},${100 - hot * 40},${90 - hot * 50})` : '#6d7884', 6);
    D.circle(0, 0, R * 0.9, '#2d333a', 4);
    // pás girando (borrão quando rápido)
    ctx.save(); ctx.rotate(this.ang);
    const blur = clamp((this.spd - 0.25) * 2, 0, 0.7);
    for (let k = 0; k < 7; k++) {
      ctx.save(); ctx.rotate(k * TAU / 7);
      ctx.beginPath(); ctx.moveTo(R * 0.25, 0); ctx.quadraticCurveTo(R * 0.6, -R * 0.42, R * 0.86, -R * 0.12); ctx.quadraticCurveTo(R * 0.6, R * 0.08, R * 0.25, 0);
      D.fs(hot > 0.5 ? '#c98d6a' : '#9aa8b3', 3); ctx.restore();
    }
    ctx.restore();
    if (blur > 0) { ctx.save(); ctx.globalAlpha = blur; D.circle(0, 0, R * 0.86, '#8796a2', 0); ctx.restore(); }
    // grade
    ctx.save(); ctx.globalAlpha = 0.6; for (let r = 0.35; r < 0.9; r += 0.17) { ctx.beginPath(); ctx.arc(0, 0, R * r, 0, TAU); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3; ctx.stroke(); } ctx.restore();
    // cubo com rosto
    const hub = R * 0.42;
    D.circle(0, 0, hub, hot > 0.4 ? '#e2a07a' : PAL.cream, 5);
    const look = this.target().x < this.x ? -0.8 : 0.8;
    D.pieEye(-hub * 0.38, -hub * 0.2, hub * 0.24, hub * 0.3, look, 0.2, (t % 150 > 144) ? 1 : 0, -1);
    D.pieEye(hub * 0.38, -hub * 0.2, hub * 0.24, hub * 0.3, look, 0.2, (t % 150 > 144) ? 1 : 0, 1);
    if (this.cheeks > 0.3) { D.circle(-hub * 0.55, hub * 0.38, hub * 0.2 * this.cheeks, '#e48b7a', 3); D.circle(hub * 0.55, hub * 0.38, hub * 0.2 * this.cheeks, '#e48b7a', 3); D.ellipse(0, hub * 0.45, hub * 0.14, hub * 0.18, '#3a1210', 3); }
    else D.mouth(0, hub * 0.42, hub * 0.8, this.mouth, 0.5, true);
    if (hot > 0.3) { ctx.save(); ctx.globalAlpha = hot * 0.6; for (let i = 0; i < 3; i++) D.puff(rand(-R, R), -R - rand(0, 30), 14, PAL.lightgrey, 2); ctx.restore(); }
    ctx.restore();
  }
}

BOSSES.push({
  id: 'ventoinha', order: 4, name: 'VENTOINHA FURACÃO', short: 'Ventoinha', area: 'Gabinete', title: '"Vou te deixar no vácuo!"', par: 130,
  song: { name: 'b4', bpm: 186, key: 9, swing: 0.58, seed: 404, lead: 'clarinet', mood: 'minor', prog: [[0, 'm'], [5, 'm'], [7, '7'], [0, 'm'], [8, 'maj7'], [5, 'm6'], [2, 'dim'], [7, '7']] },
  create: (a) => new VentoinhaBoss(a),
  platforms: () => [{ x: 170, y: 460, w: 160, col: '#8a96a3' }, { x: 470, y: 370, w: 160, col: '#8a96a3' }],
  makeBg() {
    return BossKit.cache(() => {
      // placa-mãe verde com trilhas
      ctx.fillStyle = '#3f6b4a'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = '#d6b45a'; ctx.lineWidth = 4;
      const r = rng(44);
      for (let i = 0; i < 40; i++) { let x = r() * W, y = r() * FLOOR; ctx.beginPath(); ctx.moveTo(x, y); for (let k = 0; k < 4; k++) { if (r() < 0.5) x += (r() - 0.5) * 300; else y += (r() - 0.5) * 200; ctx.lineTo(x, y); } ctx.stroke(); ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.fillStyle = '#d6b45a'; ctx.fill(); }
      ctx.restore();
      // chips e capacitores
      D.rrect(80, 80, 200, 140, 10, '#2a2a2a', 6); D.text('CPU', 180, 150, 40, PAL.lightgrey, { outline: 0 });
      for (let i = 0; i < 8; i++) { D.line(90 + i * 25, 72, 90 + i * 25, 80, 4, PAL.lightgrey); D.line(90 + i * 25, 220, 90 + i * 25, 228, 4, PAL.lightgrey); }
      for (let i = 0; i < 4; i++) { D.rrect(360 + i * 60, 110, 40, 70, 18, i % 2 ? '#2e4a8a' : '#6a2a2a', 4); D.ellipse(380 + i * 60, 112, 20, 7, PAL.lightgrey, 3); }
      for (let i = 0; i < 4; i++) D.rrect(640 + i * 40, 60, 26, 260, 4, '#1e2a1e', 4);
      // chão: chapa do gabinete
      ctx.fillStyle = '#6b737c'; ctx.fillRect(0, FLOOR, W, H - FLOOR); D.line(0, FLOOR, W, FLOOR, 7);
      for (let x = 30; x < W; x += 90) D.circle(x, FLOOR + 30, 6, PAL.lightgrey, 3);
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  drawFront(a) {
    const b = a.boss;
    if (b && b.state === 'vents' && b.st < 50 && b.ventX) for (const vx of b.ventX) { BossKit.warnMark(vx, FLOOR + 4, 40, b.st); D.rrect(vx - 34, FLOOR - 8, 68, 12, 4, PAL.red, 3); }
  },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.42, s * 0.42);
    D.circle(0, 0, 130, '#6d7884', 10); ctx.save(); ctx.rotate(t * 0.08);
    for (let k = 0; k < 7; k++) { ctx.save(); ctx.rotate(k * TAU / 7); ctx.beginPath(); ctx.moveTo(40, 0); ctx.quadraticCurveTo(80, -50, 112, -16); ctx.quadraticCurveTo(80, 10, 40, 0); D.fs('#9aa8b3', 6); ctx.restore(); }
    ctx.restore(); D.circle(0, 0, 56, PAL.cream, 9); D.pieEye(-20, -10, 13, 16, 0, 0, 0, -1); D.pieEye(20, -10, 13, 16, 0, 0, 0, 1);
    ctx.restore();
  },
});

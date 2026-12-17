'use strict';
// ============================================================================
// CHEFÃO FINAL — O VÍRUS (Núcleo do Sistema)
// ============================================================================
class VirusBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 3200, x: W - 270, y: 330, phaseAt: [0.75, 0.5, 0.25], transLen: 140 });
    this.mouth = 0.3; this.R = 130; this.eye = { x: 0, y: 0 }; this.wob = 0; this.tx = this.x; this.ty = this.y;
    this.giant = 0; this.hands = [{ x: 300, y: -200, st: 'up', t: 0 }, { x: W - 300, y: -200, st: 'up', t: 0 }]; this.spin = 0; this.core = false;
  }
  boxes() {
    if (this.phase === 2 || (this.giant > 0.5 && !this.core)) return [{ box: { x: W / 2 - 90, y: 175, w: 180, h: 130 } }];
    const R = this.core ? 50 : this.R * 0.8; return [{ box: { x: this.x - R, y: this.y - R, w: R * 2, h: R * 2 } }];
  }
  harmBoxes() {
    if (this.phase === 2) return [];
    const R = this.core ? 42 : this.R * 0.75; return [{ x: this.x - R, y: this.y - R, w: R * 2, h: R * 2 }];
  }
  intro() { this.wob += 0.1; if (this.introT === 10) FX.textPop(this.x, this.y - 200, 'FINALMENTE... VOCÊS CHEGARAM.', PAL.green, 30); if (this.introT % 6 === 0) FX.add({ x: this.x + rand(-140, 140), y: this.y + rand(-140, 140), vy: -1, life: 40, size: 22, type: 'bit', col: '#8fef8f' }); }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 200, 'CONHEÇAM MEUS AMIGOS!', PAL.green, 36);
    if (n === 2) FX.textPop(W / 2, 120, 'EU SOU O SISTEMA AGORA!', PAL.green, 40);
    if (n === 3) FX.textPop(W / 2, 140, 'NÃO! MEU NÚCLEO!', PAL.red, 44);
    Music.setIntensity(Math.min(2, n));
  }
  transUpdate() {
    this.mouth = 1; this.wob += 0.3;
    if (this.trans % 4 === 0) FX.add({ x: this.x + rand(-160, 160), y: this.y + rand(-160, 160), vx: rand(-3, 3), vy: rand(-3, 3), life: 40, size: 24, type: 'bit', col: '#8fef8f' });
    if (this.phase === 2) { this.giant = Math.min(1, this.giant + 0.012); this.x = lerp(this.x, W / 2, 0.05); this.y = lerp(this.y, 200, 0.05); }
    if (this.phase === 3) { this.giant = Math.max(0, this.giant - 0.02); this.core = true; this.x = lerp(this.x, W / 2, 0.05); this.y = lerp(this.y, 260, 0.05); this.tx = this.x; this.ty = this.y; for (const h of this.hands) h.y = lerp(h.y, -300, 0.1); }
    FX.shake(2);
  }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.wob += 0.05; this.mouth = lerp(this.mouth, 0.3, 0.1);
    if (this.phase === 2) { this.giant = Math.min(1, this.giant + 0.012); this.x = lerp(this.x, W / 2, 0.05); this.y = lerp(this.y, 200, 0.05); }
    if (this.phase === 3) { this.giant = Math.max(0, this.giant - 0.02); this.core = true; for (const h of this.hands) h.y = lerp(h.y, -300, 0.1); }
    if (this.phase < 2 || this.core) { this.x = lerp(this.x, this.tx, 0.04); this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.05) * 16, 0.06); }
    if (this.phase === 2) this.updHands(p);
    if (s === 'idle') {
      if (t === 1 && this.phase < 2) { this.tx = rand(W - 380, W - 220); this.ty = rand(250, 360); }
      if (t === 1 && this.core) { this.tx = rand(260, W - 260); this.ty = rand(170, 330); }
      if (t > (this.phase >= 2 ? 25 : 45)) {
        const opts = [['binary', 'cables', 'binary', 'spores'], ['papers', 'ads', 'cmyk', 'wind', 'cables'], ['handslam', 'binary', 'spores', 'handslam'], ['spiral', 'burst', 'spiral', 'cables']][this.phase];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'binary') {
      // fluxos de 0 e 1 em linhas
      if (t % 6 === 0 && t < 120) {
        const row = Math.floor(t / 30) % 3, ys = [FLOOR - 30, FLOOR - 120, FLOOR - 230];
        const y = this.phase === 2 ? ys[(Math.floor(t / 30) + 1) % 3] : ys[row];
        const sx = this.phase === 2 ? W + 20 : this.x - 60;
        if (t % 30 < 24) this.shoot({ x: sx, y: y + rand(-6, 6), vx: -8.5, r: 12, life: 260, parry: t % 60 === 0, ch: Math.random() < 0.5 ? '0' : '1', drawFn: (h) => D.text(h.ch, h.x, h.y, 32, h.parry ? PAL.pink : '#8fef8f', { outline: 6 }) });
        if (t % 30 === 0) SFX.tick();
      }
      if (t < 120 && this.phase !== 2) this.warnRow = [FLOOR - 30, FLOOR - 120, FLOOR - 230][Math.floor(t / 30) % 3];
      if (t > 150) { this.warnRow = null; this.go('idle'); }
    } else if (s === 'cables') {
      // cabos rasgam o chão (aviso antes)
      if (t === 1) { this.cab = []; const n = this.phase === 3 ? 5 : 3; for (let i = 0; i < n; i++) this.cab.push(clamp(p.x + (i - (n - 1) / 2) * 140 + rand(-20, 20), 40, W - 40)); SFX.charge(); }
      if (t === 45) for (const cx of this.cab) {
        SFX.explode(false); FX.shake(5);
        this.shoot({ x: cx, y: FLOOR, life: 60, offscreenKill: false,
          boxFn: (h) => { const k = Math.min(1, h.t / 6) * Math.min(1, h.life / 12); return { x: h.x - 22, y: FLOOR - 260 * k, w: 44, h: 260 * k }; },
          drawFn: (h) => { const k = Math.min(1, h.t / 6) * Math.min(1, h.life / 12); ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(h.x, FLOOR); ctx.quadraticCurveTo(h.x + Math.sin(h.t * 0.3) * 30, FLOOR - 130 * k, h.x, FLOOR - 260 * k); ctx.lineWidth = 34; ctx.strokeStyle = PAL.ink; ctx.stroke(); ctx.lineWidth = 24; ctx.strokeStyle = '#3a7a3a'; ctx.stroke(); D.circle(h.x, FLOOR - 260 * k, 20, '#8fef8f', 4); } });
      }
      if (t > 110) this.go('idle');
    } else if (s === 'spores') {
      // esporos que se dividem no ar
      if (t % 30 === 5 && t < 100) {
        SFX.pop();
        const sx = this.phase === 2 ? W / 2 : this.x, sy = this.phase === 2 ? 300 : this.y;
        const a = angTo(sx, sy, p.x, p.y - 60);
        this.shoot({ x: sx, y: sy, vx: Math.cos(a) * 5, vy: Math.sin(a) * 5, r: 20, life: 400, shootable: true, hp: 6,
          upd: (h) => { if (h.t === 45) { h.kill(this.arena, true); for (let k = 0; k < 6; k++) { const b = k / 6 * TAU; this.shoot({ x: h.x, y: h.y, vx: Math.cos(b) * 4.5, vy: Math.sin(b) * 4.5, r: 10, life: 200, parry: k === 0, drawFn: BULLETS.orb('#8fef8f') }); } SFX.pop(); } },
          drawFn: (h) => { D.circle(h.x, h.y, h.r * (1 + Math.sin(h.t * 0.5) * 0.1), '#5fbf5f', 4); for (let k = 0; k < 6; k++) { const b = k / 6 * TAU + h.t * 0.1; D.circle(h.x + Math.cos(b) * 22, h.y + Math.sin(b) * 22, 5, '#5fbf5f', 3); } } });
      }
      if (t > 130) this.go('idle');
    } else if (s === 'papers') {
      // eco da Lixeira: bolas de papel verdes
      if (t % 18 === 4 && t < 100) {
        const x0 = this.x, y0 = this.y - 80, T = 55, tx = p.x + rand(-70, 70), vy = -12, g = (2 * (FLOOR - 18 - y0 - vy * T)) / (T * T);
        SFX.paper();
        this.shoot({ x: x0, y: y0, vx: (tx - x0) / T, vy, grav: g, r: 17, life: 300, parry: Math.random() < 0.25, spin: 0.15, drawFn: (h) => { BossKit.paperBall(h); }, upd: (h) => { if (h.y > FLOOR - 17) h.kill(this.arena, false); } });
      }
      if (t > 130) this.go('idle');
    } else if (s === 'ads') {
      // eco do Pop-Up: janelinhas que atiram
      if (t % 35 === 5 && t < 105) {
        const x = rand(80, W - 420), y = rand(100, FLOOR - 230); SFX.pop();
        this.shoot({ x, y, life: 140, shootable: true, target: true, hp: 10, harm: false,
          boxFn: (h) => ({ x: h.x - 55, y: h.y - 40, w: 110, h: 80 }),
          upd: (h) => { if (h.t === 55) { const q = this.nearest(h.x, h.y); for (let k = -1; k <= 1; k++) { const a = angTo(h.x, h.y, q.x, q.y - 40) + k * 0.25; this.shoot({ x: h.x, y: h.y, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6, r: 11, life: 200, parry: k === 0 && Math.random() < 0.4, drawFn: BULLETS.star('#8fef8f') }); } SFX.zap(); } },
          drawFn: (h) => { ctx.translate(h.x, h.y); const k = Math.min(1, h.t / 8); ctx.scale(k, k); D.rrect(-55, -40, 110, 80, 6, h.flash > 0 ? PAL.yellow : '#d8f5d0', 4); D.rrect(-55, -40, 110, 18, 6, '#2f6a2f', 4); D.text('VÍRUS!', 0, 4, 22, '#2f6a2f', { outline: 0 }); if (h.flash > 0) h.flash--; } });
      }
      if (t > 150) this.go('idle');
    } else if (s === 'cmyk') {
      if (t % 10 === 2 && t < 80) { const cols = ['#3fb4c9', PAL.pink, PAL.yellow, '#8fef8f']; const k = Math.floor(t / 10) % 4; const a = angTo(this.x, this.y, p.x, p.y - 40) + rand(-0.2, 0.2); SFX.pop(); this.shoot({ x: this.x, y: this.y, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, r: 14, life: 200, parry: k === 1, drawFn: (h) => D.circle(h.x, h.y, h.r, cols[k], 3) }); }
      if (t > 110) this.go('idle');
    } else if (s === 'wind') {
      // eco da Ventoinha: vento + poeira
      if (t > 10 && t < 170) { for (const pl of this.arena.players) if (!pl.dead) pl.wind = -1.0; if (t % 3 === 0) FX.add({ x: W, y: rand(60, FLOOR), vx: -rand(14, 22), life: 60, size: 3, type: 'line', col: '#8fef8f', drag: 1 }); }
      if (t % 26 === 10 && t < 160) this.shoot({ x: W + 20, y: choose([FLOOR - 26, FLOOR - 110]), vx: -7, r: 20, life: 300, shootable: true, hp: 5, parry: Math.random() < 0.2, spin: -0.15, drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); D.star(0, 0, 24, h.parry ? PAL.pink : '#5fbf5f', 0); } });
      if (t > 180) this.go('idle');
    } else if (s === 'handslam') {
      // fase gigante: mãos descem onde o jogador está
      const hd = this.hands[t % 120 < 60 ? 0 : 1];
      if (t === 1 || t === 60) { const h = this.hands[t === 1 ? 0 : 1]; h.st = 'aim'; h.t = 0; h.tx = p.x; }
      if (t > 130) this.go('idle');
    } else if (s === 'spiral') {
      this.spin += 0.13;
      if (t % 6 === 0 && t < 160) { for (let k = 0; k < 3; k++) { const a = this.spin + k * TAU / 3; this.shoot({ x: this.x, y: this.y, vx: Math.cos(a) * 4.5, vy: Math.sin(a) * 4.5, r: 10, life: 260, parry: t % 48 === 0 && k === 0, drawFn: BULLETS.orb('#8fef8f') }); } if (t % 12 === 0) SFX.tick(); }
      if (t > 180) this.go('idle');
    } else if (s === 'burst') {
      if (t % 30 === 5 && t < 120) { SFX.zap(); FX.shake(4); const n = 14, off = rand(0, TAU); for (let k = 0; k < n; k++) { const a = off + k / n * TAU; this.shoot({ x: this.x, y: this.y, vx: Math.cos(a) * 5.5, vy: Math.sin(a) * 5.5, r: 11, life: 260, parry: k === 0, drawFn: BULLETS.star('#8fef8f') }); } }
      if (t > 150) this.go('idle');
    }
  }
  updHands(p) {
    for (const h of this.hands) {
      h.t++;
      if (h.st === 'up') { h.y = lerp(h.y, -200, 0.1); }
      else if (h.st === 'aim') { h.x = lerp(h.x, h.tx, 0.15); h.y = lerp(h.y, 120, 0.1); if (h.t === 10) SFX.charge(); if (h.t > 40) { h.st = 'down'; h.t = 0; } }
      else if (h.st === 'down') { h.y += 30; if (h.y >= FLOOR - 70) { h.y = FLOOR - 70; h.st = 'rest'; h.t = 0; SFX.thud(); FX.shake(14); FX.dust(h.x, FLOOR, 10); BossKit.shockwave(this.arena, h.x - 90, -1, 8, { col: '#8fef8f' }); BossKit.shockwave(this.arena, h.x + 90, 1, 8, { col: '#8fef8f' }); } }
      else if (h.st === 'rest') { if (h.t > 40) { h.st = 'up'; h.t = 0; } }
      if (h.st === 'down' || (h.st === 'rest' && h.t < 6)) for (const pl of this.players()) if (rectHit({ x: h.x - 85, y: h.y - 70, w: 170, h: 140 }, pl.hurtbox)) pl.hurt(this.arena);
    }
  }
  drawBlob(R, t) {
    // corpo de pixels gosmentos
    ctx.beginPath();
    for (let i = 0; i < 24; i++) { const a = i / 24 * TAU, r = R * (1 + Math.sin(a * 5 + this.wob) * 0.07 + Math.sin(a * 3 - this.wob * 1.3) * 0.05); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    ctx.closePath(); D.fs('#3f8f3f', 7);
    ctx.save(); ctx.clip();
    for (let i = 0; i < 18; i++) { const r = rng(i * 7 + 3); ctx.fillStyle = r() < 0.5 ? '#5fbf5f' : '#2f6a2f'; const s = R * 0.18; ctx.fillRect(Math.round((r() - 0.5) * R * 1.8 / s) * s, Math.round((r() - 0.5) * R * 1.8 / s) * s, s, s); }
    ctx.restore();
    // antenas/espinhos
    for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.38; const x1 = Math.cos(a) * R * 0.95, y1 = Math.sin(a) * R * 0.95, x2 = Math.cos(a) * R * 1.35, y2 = Math.sin(a) * R * 1.35 + Math.sin(this.wob + k) * 6; D.line(x1, y1, x2, y2, 9); D.line(x1, y1, x2, y2, 4, '#8fef8f'); D.circle(x2, y2, 10, k % 2 ? PAL.yellow : '#8fef8f', 3); }
    // olho único
    const q = this.target(); const a = angTo(this.x, this.y, q.x, q.y);
    D.ellipse(0, -R * 0.15, R * 0.42, R * 0.36, PAL.white, 5);
    D.circle(Math.cos(a) * R * 0.14, -R * 0.15 + Math.sin(a) * R * 0.1, R * 0.17, '#c23a3a', 4);
    D.circle(Math.cos(a) * R * 0.14, -R * 0.15 + Math.sin(a) * R * 0.1, R * 0.08, PAL.ink, 0);
    D.line(-R * 0.45, -R * 0.55, R * 0.4, -R * 0.42, 10);
    // boca serrilhada
    const m = this.mouth;
    ctx.beginPath(); ctx.moveTo(-R * 0.5, R * 0.35);
    for (let i = 0; i <= 8; i++) ctx.lineTo(-R * 0.5 + i * R * 0.125, R * 0.35 + (i % 2 ? R * 0.1 : 0) - m * R * 0.05);
    for (let i = 8; i >= 0; i--) ctx.lineTo(-R * 0.5 + i * R * 0.125, R * 0.35 + m * R * 0.3 + (i % 2 ? 0 : -R * 0.08));
    ctx.closePath(); D.fs('#1a0e0e', 4);
  }
  draw() {
    const t = this.t;
    ctx.save();
    // fase gigante: rosto enorme ao fundo + mãos
    if (this.giant > 0.01) {
      ctx.save(); ctx.globalAlpha = Math.min(1, this.giant * 1.5);
      ctx.translate(W / 2, 250 + (1 - this.giant) * 200); ctx.scale(0.5 + this.giant * 1.6, 0.5 + this.giant * 1.6);
      this.drawBlob(this.R, t);
      ctx.restore();
      for (const h of this.hands) {
        if (h.y < -150) continue;
        ctx.save(); ctx.translate(h.x, h.y);
        if (h.st === 'aim') { ctx.save(); ctx.translate(0, FLOOR - h.y); BossKit.warnMark(0, 4, 90, t); ctx.restore(); }
        D.glove(0, 0, 5.5, Math.PI / 2, true, '#d8f5d0');
        ctx.restore();
      }
    }
    if (this.phase === 2 && this.trans <= 0) { ctx.restore(); return; }
    if (this.giant > 0.6 && this.phase === 2) { ctx.restore(); return; }
    ctx.translate(this.x, this.y);
    if (this.core) {
      // núcleo exposto: pequeno, brilhante, em pânico
      const pulse = 1 + Math.sin(t * 0.3) * 0.08;
      ctx.save(); ctx.globalAlpha = 0.35; D.circle(0, 0, 70 * pulse, '#8fef8f', 0); ctx.restore();
      ctx.rotate(t * 0.05);
      ctx.beginPath(); for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, r = (i % 2 ? 38 : 52) * pulse; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); D.fs('#5fbf5f', 6);
      ctx.rotate(-t * 0.05);
      D.circle(0, 0, 28, PAL.white, 4); const q = this.target(), a = angTo(this.x, this.y, q.x, q.y);
      D.circle(Math.cos(a) * 9, Math.sin(a) * 9, 13, '#c23a3a', 3); D.circle(Math.cos(a) * 9, Math.sin(a) * 9, 6, PAL.ink, 0);
      for (let k = 0; k < 2; k++) { const sx = k ? 1 : -1; D.line(sx * 40, 10, sx * 60, 26 + Math.sin(t * 0.4 + k) * 6, 6); D.glove(sx * 64, 30 + Math.sin(t * 0.4 + k) * 6, 1.1, sx > 0 ? 0.6 : Math.PI - 0.6, false, '#d8f5d0'); }
    } else if (this.giant < 0.6) {
      this.drawBlob(this.R, t);
      // tentáculos-cabo
      for (let k = 0; k < 2; k++) { const sx = k ? 1 : -1; D.noodle(sx * this.R * 0.9, this.R * 0.3, sx * this.R * 1.4, this.R * 0.2 + Math.sin(t * 0.07 + k) * 30, sx * 20, 14, '#3f8f3f'); D.glove(sx * this.R * 1.45, this.R * 0.2 + Math.sin(t * 0.07 + k) * 30, 2.2, sx > 0 ? 0 : Math.PI, true, '#d8f5d0'); }
    }
    ctx.restore();
  }
  drawFront() {
    if (this.state === 'cables' && this.st < 45 && this.cab) for (const cx of this.cab) { BossKit.warnMark(cx, FLOOR + 4, 40, this.st); FX.add({ x: cx + rand(-20, 20), y: FLOOR, vy: -rand(1, 3), life: 10, size: 5, type: 'spark', col: '#8fef8f' }); }
    if (this.warnRow != null && this.state === 'binary') { ctx.save(); ctx.globalAlpha = 0.12; ctx.fillStyle = '#8fef8f'; ctx.fillRect(0, this.warnRow - 20, W, 40); ctx.restore(); }
  }
}

BOSSES.push({
  id: 'virus', order: 10, name: 'O VÍRUS', short: 'O VÍRUS', area: 'Núcleo do Sistema', title: '"Vocês não podem me desinstalar!"', par: 200,
  song: { name: 'b10', bpm: 182, key: 1, swing: 0.58, seed: 1010, lead: 'organ', mood: 'spooky', prog: [[0, 'm'], [1, 'maj7'], [0, 'm'], [7, '7'], [5, 'm6'], [1, 'maj7'], [7, 'aug'], [7, '7'], [0, 'm'], [10, '7'], [8, 'maj7'], [7, '7'], [5, 'm'], [2, 'dim'], [7, '7'], [0, 'm']] },
  create: (a) => new VirusBoss(a),
  platforms: () => [{ x: 150, y: 470, w: 170, col: '#2f6a2f' }, { x: 555, y: 400, w: 170, col: '#2f6a2f' }, { x: 960, y: 470, w: 170, col: '#2f6a2f' }],
  makeBg() {
    return BossKit.cache(() => {
      ctx.fillStyle = '#0d1a10'; ctx.fillRect(0, 0, W, H);
      // grade em perspectiva
      ctx.strokeStyle = 'rgba(95,191,95,0.35)'; ctx.lineWidth = 2;
      for (let i = -20; i <= 20; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 20, 300); ctx.lineTo(W / 2 + i * 120, FLOOR); ctx.stroke(); }
      for (let k = 0; k < 8; k++) { const y = 300 + Math.pow(k / 8, 1.8) * (FLOOR - 300); ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
      ctx.fillStyle = '#0a140c'; ctx.fillRect(0, FLOOR, W, H - FLOOR); D.line(0, FLOOR, W, FLOOR, 7, '#5fbf5f');
    });
  },
  rain: null,
  drawBack(a) {
    ctx.drawImage(a.bg, 0, 0);
    // chuva de código animada
    const def = a.def;
    if (!def.rain) { def.rain = []; for (let i = 0; i < 40; i++) def.rain.push({ x: Math.random() * W, y: Math.random() * H, v: rand(2, 6), c: [] }); }
    ctx.save(); ctx.globalAlpha = 0.35;
    for (const r of def.rain) {
      r.y += r.v; if (r.y > FLOOR + 100) { r.y = -100; r.x = Math.random() * W; }
      for (let k = 0; k < 6; k++) D.text(((r.x * 7 + k * 13 + Math.floor(r.y / 30)) | 0) % 2 ? '1' : '0', r.x, r.y - k * 24, 20, k === 0 ? '#cfffcf' : '#5fbf5f', { outline: 0 });
    }
    ctx.restore();
  },
  drawPlatform: null,
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.42, s * 0.42);
    ctx.beginPath(); for (let i = 0; i < 20; i++) { const a = i / 20 * TAU, r = 100 * (1 + Math.sin(a * 5 + t * 0.1) * 0.08); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); D.fs('#3f8f3f', 9);
    D.ellipse(0, -15, 42, 36, PAL.white, 7); D.circle(0, -15, 18, '#c23a3a', 6); D.circle(0, -15, 8, PAL.ink, 0);
    ctx.restore();
  },
});

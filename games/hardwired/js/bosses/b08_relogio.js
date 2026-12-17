'use strict';
// ============================================================================
// CHEFÃO 8 — DESPERTADOR DO SISTEMA (BIOS)
// ============================================================================
class RelogioBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 2300, x: W - 240, y: FLOOR, phaseAt: [0.66, 0.33], transLen: 120 });
    this.mouth = 0.2; this.ring = 0; this.door = 0; this.handA = 0; this.frozen = 0; this.pend = null; this.hourglass = 0;
  }
  boxes() { return [{ box: { x: this.x - 140, y: this.y - 330, w: 280, h: 280 } }]; }
  harmBoxes() { return [{ x: this.x - 125, y: this.y - 320, w: 250, h: 270 }]; }
  intro() { this.ring = this.introT < 50 ? 1 : 0; if (this.introT % 8 === 0 && this.introT < 50) SFX.bell(); if (this.introT === 10) FX.textPop(this.x, this.y - 400, 'TRIIIIIM! HORA DE APANHAR!', PAL.yellow, 32); }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 400, 'O TEMPO VOA!', PAL.red, 40);
    if (n === 2) FX.textPop(this.x, this.y - 400, 'PAREM O TEMPO!', PAL.red, 40);
  }
  transUpdate() { this.ring = 1; if (this.trans % 10 === 0) SFX.bell(); this.handA += 0.3; }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.mouth = lerp(this.mouth, 0.2, 0.1); this.ring = Math.max(0, this.ring - 0.05); this.door = lerp(this.door, 0, 0.1);
    this.handA += this.frozen > 0 ? 0 : 0.02;
    if (this.frozen > 0) { this.frozen--; if (this.frozen === 0) this.unfreeze(); }
    if (s === 'idle') {
      if (t > (this.phase === 2 ? 35 : 50)) {
        const opts = this.phase === 0 ? ['numbers', 'cuckoo', 'tick'] : this.phase === 1 ? ['pendulum', 'sand', 'numbers', 'cuckoo'] : ['freeze', 'numbers', 'alarm', 'pendulum'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'numbers') {
      if (t % 14 === 4 && t < 12 * 14 * (this.phase ? 0.7 : 0.5)) this.throwNum(p, (Math.floor(t / 14) % 12) + 1);
      if (t > 140) this.go('idle');
    } else if (s === 'cuckoo') {
      if (t % 34 === 6 && t < 110) {
        this.door = 1; SFX.whistle(); FX.textPop(this.x, this.y - 380, 'CUCO!', PAL.cream, 28);
        const ph = rand(0, TAU), base = rand(FLOOR - 230, FLOOR - 70);
        this.shoot({ x: this.x - 20, y: this.y - 360, vx: -5, vy: 0, r: 22, life: 400, shootable: true, target: true, hp: 8, parry: Math.random() < 0.2, base, ph,
          boxFn: (h) => ({ x: h.x - 22, y: h.y - 18, w: 44, h: 36 }),
          upd: (h) => { h.base2 = h.base2 == null ? h.y : lerp(h.base2, h.base, 0.03); h.y = h.base2 + Math.sin(h.t * 0.12 + h.ph) * 40; },
          drawFn: (h) => { ctx.translate(h.x, h.y); D.ellipse(0, 0, 24, 17, h.parry ? PAL.pink : h.flash > 0 ? PAL.yellow : '#c38b4d', 3); D.poly([-24, -2, -36, 2, -24, 6], PAL.orange, 2); D.pieEye(-10, -5, 5, 6, -1, 0, 0); const wg = Math.sin(h.t * 0.6) * 10; D.ellipse(4, -6 - wg, 12, 6, '#a06a32', 3, -0.4); if (h.flash > 0) h.flash--; },
          onDeath: (h, a, q) => { if (!q) { FX.burst(h.x, h.y, 6, { type: 'spark', col: '#c38b4d' }); SFX.pop(); } } });
      }
      if (t > 150) this.go('idle');
    } else if (s === 'tick') {
      // TIC (embaixo) — TAC (em cima), ondas alternadas
      if (t % 32 === 8 && t < 140) {
        const high = Math.floor(t / 32) % 2 === 1;
        SFX.tick(); FX.textPop(this.x - 80, this.y - 300, high ? 'TAC!' : 'TIC!', PAL.cream, 30);
        this.shoot({ x: this.x - 140, y: high ? FLOOR - 100 : FLOOR - 28, vx: -8, r: 10, life: 300,
          boxFn: (h) => ({ x: h.x - 16, y: h.y - 26, w: 32, h: 52 }),
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.beginPath(); ctx.arc(14, 0, 30, Math.PI * 0.65, Math.PI * 1.35); ctx.lineWidth = 12; ctx.strokeStyle = PAL.ink; ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = PAL.cream; ctx.stroke(); } });
      }
      if (t > 170) this.go('idle');
    } else if (s === 'pendulum') {
      // pêndulo gigante balança do teto: pule o peso!
      if (t === 1) { SFX.charge(); this.pend = { a: -1.2, va: 0, t: 0 }; }
      const P = this.pend;
      if (P) {
        P.t++;
        if (t > 50) { P.va += -Math.sin(P.a) * 0.0007; P.a += P.va; }
        const px = W / 2 - 100, py = -40, L = 620;
        P.bx = px + Math.sin(P.a) * L; P.by = py + Math.cos(P.a) * L;
        if (t > 50) for (const pl of this.players()) if (circleRect(P.bx, P.by, 44, pl.hurtbox)) pl.hurt(this.arena);
        if (t > 50 && Math.abs(P.a) < 0.05 && Math.abs(P.va) > 0.01 && t % 2 === 0) { SFX.whistle(); }
      }
      if (t > (this.phase === 2 ? 330 : 400)) { this.pend = null; this.go('idle'); }
      if (t > 60 && t % 55 === 0) this.throwNum(p, randi(1, 12));
    } else if (s === 'sand') {
      // ampulheta vira e chove areia em colunas (uma coluna livre)
      if (t === 1) { this.hourglass = 1; SFX.charge(); this.gap = randi(0, 5); }
      if (t > 30 && t < 150 && t % 6 === 0) {
        for (let i = 0; i < 6; i++) {
          if (i === this.gap || i === this.gap + 1) continue;
          if (Math.random() < 0.55) this.shoot({ x: 60 + i * 170 + rand(-40, 40), y: -10, vy: 6, r: 8, life: 200, parry: Math.random() < 0.05, upd: (h) => { if (h.y > FLOOR - 6) h.kill(this.arena, true); }, drawFn: (h) => { D.circle(h.x, h.y, h.r, h.parry ? PAL.pink : PAL.tan, 2); } });
        }
        if (t % 40 === 0) { this.gap = clamp(this.gap + choose([-1, 1]), 0, 4); }
      }
      if (t > 170) { this.hourglass = 0; this.go('idle'); }
    } else if (s === 'freeze') {
      // para o tempo: tudo congela, ele espalha estrelas congeladas, e depois tudo dispara junto
      if (t === 1) { SFX.bell(); FX.flash(0.5, '#cfe7ff'); this.frozen = 100; FX.textPop(W / 2, 200, 'TEMPO PARADO!', PAL.cream, 44); for (const h of this.arena.hazards) { h.fz = [h.vx, h.vy, h.grav]; h.vx = h.vy = h.grav = 0; } }
      if (t > 10 && t < 80 && t % 8 === 0) {
        const a = angTo(this.x, this.y - 200, p.x, p.y - 40) + rand(-0.6, 0.6), d = rand(120, 380);
        const sx = this.x - 40 + Math.cos(a) * d, sy = this.y - 200 + Math.sin(a) * d;
        this.shoot({ x: sx, y: sy, r: 13, life: 400, parry: Math.random() < 0.2, fz: [Math.cos(a) * 7, Math.sin(a) * 7, 0], drawFn: BULLETS.star(PAL.cream) });
        SFX.tick();
      }
      if (t > 130) this.go('idle');
    } else if (s === 'alarm') {
      // sino toca: ondas de choque pelo chão dos dois lados + lá em cima
      if (t % 40 === 5 && t < 160) {
        this.ring = 1; SFX.bell(); FX.shake(6);
        BossKit.shockwave(this.arena, this.x - 140, -1, 9, { col: PAL.yellow });
        if (t % 80 === 45) for (let k = 0; k < 5; k++) { const a = Math.PI + (k - 2) * 0.25; this.shoot({ x: this.x, y: this.y - 380, vx: Math.cos(a) * 6, vy: Math.sin(a) * 6 + 2, r: 12, life: 200, parry: k === 2, drawFn: BULLETS.orb(PAL.yellow) }); }
      }
      if (t > 190) this.go('idle');
    }
  }
  throwNum(p, n) {
    const x0 = this.x - 60, y0 = this.y - 200, T = rand(46, 60), tx = p.x + rand(-90, 90), vy = -rand(9, 13), g = (2 * (FLOOR - 20 - y0 - vy * T)) / (T * T);
    SFX.tick(); this.mouth = 0.6;
    this.shoot({ x: x0, y: y0, vx: (tx - x0) / T, vy, grav: g, r: 18, life: 300, spin: rand(-0.2, 0.2), parry: n === 12 || n === 6, bounce: 1,
      upd: (h) => { if (h.y > FLOOR - 18 && h.vy > 0) { if (h.bounce-- > 0) { h.vy *= -0.5; h.y = FLOOR - 18; } else h.kill(this.arena, false); } },
      drawFn: (h) => D.text(String(n), h.x, h.y, 46, h.parry ? PAL.pink : PAL.cream, { outline: 8, rot: h.rot }) });
  }
  unfreeze() {
    SFX.bell(); FX.flash(0.3, '#fff');
    for (const h of this.arena.hazards) if (h.fz) { [h.vx, h.vy, h.grav] = h.fz; h.vx *= 1.2; h.vy *= 1.2; h.fz = null; }
  }
  draw() {
    const t = this.t;
    ctx.save();
    // pêndulo
    if (this.pend && this.pend.bx != null) {
      const P = this.pend, px = W / 2 - 100, py = -40;
      D.line(px, py, P.bx, P.by, 10, PAL.ink); D.line(px, py, P.bx, P.by, 5, PAL.gold);
      D.circle(P.bx, P.by, 44, PAL.gold, 6); D.circle(P.bx, P.by, 28, '#f0cf6a', 3); D.shine(P.bx - 14, P.by - 14, 8);
    } else if (this.pend) {
      D.line(W / 2 - 100, -40, W / 2 - 100 + Math.sin(-1.2) * 620, -40 + Math.cos(-1.2) * 620, 4, PAL.red);
    }
    D.shadow(this.x, FLOOR + 4, 120, 0.3);
    ctx.translate(this.x, this.y);
    const shake = this.ring > 0.3 ? rand(-3, 3) : 0;
    ctx.translate(shake, 0);
    // pés
    D.noodle(-60, -50, -80, 0, 8, 12); D.shoe(-85, 2, 2.1, -1, PAL.darkred);
    D.noodle(60, -50, 80, 0, -8, 12); D.shoe(85, 2, 2.1, 1, PAL.darkred);
    // sinos e martelinho
    for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * 90, -330); ctx.rotate(sx * 0.5 + (this.ring > 0.3 ? rand(-0.2, 0.2) : 0)); ctx.beginPath(); ctx.arc(0, 0, 58, Math.PI, 0); ctx.closePath(); D.fs(PAL.gold, 6); D.circle(0, -60, 10, PAL.gold, 4); ctx.restore(); }
    D.line(0, -340, (this.ring > 0.3 ? Math.sin(t * 1.5) * 40 : 0), -395, 7); D.circle(this.ring > 0.3 ? Math.sin(t * 1.5) * 40 : 0, -395, 12, PAL.ink, 0);
    // corpo redondo
    D.circle(0, -190, 145, PAL.red, 7);
    D.circle(0, -190, 120, PAL.cream, 5);
    for (let i = 0; i < 12; i++) { const a = i / 12 * TAU - Math.PI / 2; D.text(String(i === 0 ? 12 : i), Math.cos(a) * 100, -190 + Math.sin(a) * 100, 22, PAL.ink, { outline: 0, font: 'slab' }); }
    // portinha do cuco
    if (this.door > 0.1) { D.rrect(-24, -360, 48, 44, 6, '#2b1a10', 4); D.ellipse(0, -340, 14, 10, '#c38b4d', 3); }
    // rosto
    const look = this.target().x < this.x ? -0.7 : 0.7;
    D.pieEye(-42, -215, 24, 30, look, 0.2, (t % 140 > 134) ? 1 : 0, this.phase ? -1 : 0);
    D.pieEye(42, -215, 24, 30, look, 0.2, (t % 140 > 134) ? 1 : 0, this.phase ? 1 : 0);
    // bigode = ponteiros
    ctx.save(); ctx.translate(0, -175); ctx.rotate(Math.sin(this.handA) * 0.15);
    D.line(0, 0, -70, -8, 10); D.line(0, 0, 70, -8, 10); D.circle(0, 0, 10, PAL.ink, 0); ctx.restore();
    D.mouth(0, -140, 80, this.mouth + this.ring * 0.5, 0.6, true);
    // ampulheta na mão
    D.noodle(-140, -190, -200, -260, 16, 12);
    if (this.hourglass > 0) { ctx.save(); ctx.translate(-210, -300); ctx.rotate(this.state === 'sand' ? Math.min(Math.PI, this.st * 0.1) : 0); D.poly([-26, -40, 26, -40, 4, 0, 26, 40, -26, 40, -4, 0], '#d9ecf2', 4); D.poly([-14, 30, 14, 30, 0, 12], PAL.tan, 0); ctx.restore(); }
    D.glove(-200, -265, 2, -Math.PI / 2 - 0.4, this.hourglass > 0);
    D.noodle(140, -190, 200, -140 + Math.sin(t * 0.07) * 10, -16, 12); D.glove(200, -140 + Math.sin(t * 0.07) * 10, 2, 0.3, true);
    ctx.restore();
    // tinta azulada enquanto o tempo está parado
    if (this.frozen > 0) { ctx.save(); ctx.globalAlpha = 0.18; ctx.fillStyle = '#9fc6ff'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
  }
  drawFront() {
    if (this.state === 'sand' && this.st > 1) for (let i = 0; i < 6; i++) if (i === this.gap || i === this.gap + 1) { ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = PAL.green; ctx.fillRect(60 + i * 170 - 80, 0, 160, FLOOR); ctx.restore(); }
  }
}

BOSSES.push({
  id: 'relogio', order: 8, name: 'DESPERTADOR DO SISTEMA', short: 'Despertador', area: 'BIOS', title: '"Seu tempo acabou, literalmente!"', par: 145,
  song: { name: 'b8', bpm: 176, key: 3, swing: 0.62, seed: 808, lead: 'xylo', mood: 'march', prog: [[0, '6'], [7, '7'], [0, '6'], [7, '7'], [5, '6'], [0, '6'], [2, '7'], [7, '7'], [0, '6'], [7, '7'], [0, '6'], [9, '7'], [2, 'm7'], [7, '7'], [0, '6'], [0, '6']] },
  create: (a) => new RelogioBoss(a),
  platforms: () => [{ x: 160, y: 470, w: 170, col: '#7b5232' }],
  makeBg() {
    return BossKit.cache(() => {
      // tela azul da BIOS com engrenagens
      ctx.fillStyle = '#244a8a'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.25; for (let y = 0; y < FLOOR; y += 4) { ctx.fillStyle = '#000'; ctx.fillRect(0, y, W, 1); } ctx.restore();
      ['BIOS SETUP v1.0', 'Data .......... 01/01/1930', 'Hora .......... ??:??', 'Memória ....... 640K (basta!)', 'Boot .......... Disquete'].forEach((l, i) => D.text(l, 80, 70 + i * 40, 26, '#d8e4ff', { align: 'left', outline: 0, font: 'slab' }));
      const gear = (x, y, r, n, col) => { ctx.save(); ctx.translate(x, y); ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i / (n * 2) * TAU, rr = i % 2 ? r : r * 1.18; ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } ctx.closePath(); D.fs(col, 5); D.circle(0, 0, r * 0.35, '#244a8a', 4); ctx.restore(); };
      ctx.globalAlpha = 0.55; gear(820, 160, 90, 12, '#c9a24a'); gear(960, 280, 60, 9, '#a8843a'); gear(700, 330, 50, 8, '#c9a24a'); ctx.globalAlpha = 1;
      ctx.fillStyle = '#5b4030'; ctx.fillRect(0, FLOOR, W, H - FLOOR); D.line(0, FLOOR, W, FLOOR, 7);
      for (let x = 0; x < W; x += 90) D.rrect(x + 5, FLOOR + 14, 80, 20, 6, '#7b5a40', 3);
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.4, s * 0.4);
    for (const sx of [-1, 1]) { ctx.save(); ctx.translate(sx * 70, -100); ctx.rotate(sx * 0.5); ctx.beginPath(); ctx.arc(0, 0, 44, Math.PI, 0); ctx.closePath(); D.fs(PAL.gold, 8); ctx.restore(); }
    D.circle(0, 0, 110, PAL.red, 9); D.circle(0, 0, 88, PAL.cream, 7); D.pieEye(-30, -20, 18, 22, 0, 0, 0, -1); D.pieEye(30, -20, 18, 22, 0, 0, 0, 1);
    ctx.save(); ctx.rotate(t * 0.05); D.line(0, 0, 0, -60, 8); ctx.restore(); ctx.restore();
  },
});

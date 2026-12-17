'use strict';
// ============================================================================
// CHEFÃO 5 — DJ CD-ROM (Leitor de Mídia)
// ============================================================================
class CDBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 2100, x: W - 260, y: 300, phaseAt: [0.66, 0.33], transLen: 110 });
    this.spin = 0; this.mouth = 0.2; this.beat = 0; this.tray = 0; this.rolling = false; this.vx = 0; this.R = 120; this.speakers = 0; this.lean = 0;
  }
  boxes() { return [{ box: { x: this.x - this.R * 0.8, y: this.y - this.R * 0.8, w: this.R * 1.6, h: this.R * 1.6 } }]; }
  harmBoxes() { const r = this.R * 0.82; return [{ x: this.x - r, y: this.y - r, w: r * 2, h: r * 2 }]; }
  intro() { this.spin += 0.1; this.beat = Math.abs(Math.sin(this.introT * 0.2)); if (this.introT === 15) FX.textPop(this.x, this.y - 180, 'SOLTA O SOM!', PAL.yellow, 40); }
  onPhase(n) {
    if (n === 1) { FX.textPop(this.x, this.y - 180, 'AUMENTA O VOLUME!', PAL.red, 38); }
    if (n === 2) { FX.textPop(this.x, this.y - 180, 'DISCO ARRANHADO!!', PAL.red, 38); }
  }
  transUpdate() {
    this.spin += 0.3; this.mouth = 1;
    if (this.phase === 1) this.speakers = Math.min(1, this.speakers + 0.02);
    if (this.phase === 2) { this.y = lerp(this.y, FLOOR - this.R, 0.05); this.x = lerp(this.x, W - 200, 0.05); }
    if (this.trans % 7 === 0) this.note(this.x + rand(-80, 80), this.y - 100, rand(-3, 3), rand(-6, -3), false, true);
  }
  note(x, y, vx, vy, parry, decor) {
    const ch = choose(['♪', '♫', '♩']);
    return this.shoot({ x, y, vx, vy, r: 15, life: decor ? 40 : 320, parry, harm: !decor, grav: decor ? 0.1 : 0,
      drawFn: (h) => { if (decor) ctx.globalAlpha = h.life / 40; D.text(ch, h.x, h.y, 40, h.parry ? PAL.pink : PAL.ink, { outline: 5, stroke: h.parry ? PAL.ink : PAL.cream }); } });
  }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.spin += this.rolling ? 0 : 0.08; this.mouth = lerp(this.mouth, 0.2, 0.1); this.tray = lerp(this.tray, 0, 0.08);
    this.beat = Math.max(0, Math.sin(this.t * 0.31)) ** 4;
    if (this.phase < 2) this.y = 300 + Math.sin(this.t * 0.05) * 20;
    else if (!this.rolling) this.y = lerp(this.y, FLOOR - this.R, 0.1);
    if (this.phase >= 1) this.speakers = Math.min(1, this.speakers + 0.02);
    if (s === 'idle') {
      if (t > (this.phase === 2 ? 30 : 50)) {
        const opts = this.phase === 0 ? ['notes', 'frisbee', 'scratch'] : this.phase === 1 ? ['notes', 'waves', 'frisbee', 'scratch'] : ['roll', 'laser', 'notes', 'roll'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'notes') {
      // onda senoidal de notas musicais
      if (t % 9 === 0 && t < 140) {
        const base = this.y + Math.sin(t * 0.09) * 110;
        const n = this.note(this.x - this.R, base, -5.5, 0, t % 54 === 0, false);
        const ph = t * 0.09; n.upd = (h) => { h.vy = Math.cos(h.t * 0.06 + ph) * 1.6; };
        this.mouth = 0.6; if (t % 18 === 0) SFX.tick();
      }
      if (t > 170) this.go('idle');
    } else if (s === 'frisbee') {
      // discos voadores que ricocheteiam nas paredes
      if (t === 10 || t === 50 || (this.phase && t === 90)) {
        SFX.whistle(); this.tray = 1;
        const a = angTo(this.x, this.y, p.x, p.y - 40);
        this.shoot({ x: this.x - 60, y: this.y + 40, vx: Math.cos(a) * 9, vy: Math.sin(a) * 9, r: 30, life: 330, spin: 0.3, bounces: 3, parry: false, shootable: true, hp: 14,
          upd: (h) => {
            if ((h.x < 30 && h.vx < 0) || (h.x > W - 30 && h.vx > 0)) { h.vx *= -1; if (h.bounces-- <= 0) h.kill(this.arena, false); SFX.tick(); }
            if ((h.y < 30 && h.vy < 0) || (h.y > FLOOR - 30 && h.vy > 0)) { h.vy *= -1; if (h.bounces-- <= 0) h.kill(this.arena, false); SFX.tick(); }
          },
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.scale(1, 0.55); D.circle(0, 0, 30, PAL.ink, 3); ctx.strokeStyle = '#555'; ctx.lineWidth = 2; for (let r = 12; r < 28; r += 5) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); } D.circle(0, 0, 9, h.flash > 0 ? PAL.yellow : PAL.red, 3); if (h.flash > 0) h.flash--; },
          onDeath: (h, a, q) => { if (!q) { FX.burst(h.x, h.y, 8, { type: 'spark', col: PAL.ink }); SFX.pop(); } } });
      }
      if (t > 130) this.go('idle');
    } else if (s === 'scratch') {
      // "arranhão": linha de agulha percorre chão ou altura média
      if (t === 1) { this.scrY = Math.random() < 0.5 ? FLOOR - 26 : FLOOR - 120; SFX.charge(); }
      if (t === 45) {
        SFX.laser(); FX.shake(5);
        this.shoot({ x: W + 40, y: this.scrY, vx: -13, life: 200, r: 10,
          boxFn: (h) => ({ x: h.x - 60, y: h.y - 14, w: 120, h: 28 }),
          drawFn: (h) => { ctx.translate(h.x, h.y); D.rrect(-60, -10, 120, 20, 10, PAL.lightgrey, 4); D.poly([-60, 0, -80, -6, -80, 6], PAL.ink, 2); for (let i = 0; i < 4; i++) D.line(10 + i * 14, -16, 20 + i * 14, -24, 3); } });
      }
      if (t > 90) this.go('idle');
    } else if (s === 'waves') {
      // caixas de som: ondas sonoras em arcos com um buraco
      if (t % 40 === 10 && t < 160) {
        const left = (t / 40) % 2 < 1;
        const sx = left ? 30 : W - 30, gap = rand(FLOOR - 200, FLOOR - 70);
        SFX.boing(); FX.shake(3);
        this.shoot({ x: sx, y: FLOOR, vx: left ? 6 : -6, life: 260, r: 10, gap, left,
          hitFn: (h, pl) => { const hb = pl.hurtbox; if (hb.x > h.x + 10 || hb.x + hb.w < h.x - 10) return false; return !(hb.y > h.gap - 75 && hb.y + hb.h < h.gap + 75); },
          drawFn: (h) => { ctx.translate(h.x, 0); ctx.lineCap = 'round'; for (let y = 60; y < FLOOR; y += 34) { if (Math.abs(y - h.gap) < 75) continue; D.line(0, y, 0, y + 20, 12, h.left ? PAL.navy : PAL.purple); } } });
      }
      if (t > 190) this.go('idle');
    } else if (s === 'roll') {
      // fase 3: o CD rola como uma serra
      if (t === 1) { this.rolling = true; this.vx = this.x > W / 2 ? -12 : 12; SFX.charge(); }
      if (t > 20) {
        this.x += this.vx; this.spin += this.vx * 0.012;
        if (t % 6 === 0) FX.add({ x: this.x, y: FLOOR, vx: -this.vx * 0.2, vy: -rand(1, 4), g: 0.2, life: 20, size: 5, type: 'spark', col: PAL.yellow });
        if (this.x < this.R || this.x > W - this.R) { this.x = clamp(this.x, this.R, W - this.R); this.vx *= -1; SFX.thud(); FX.shake(8); this.rolls = (this.rolls || 0) + 1; for (let k = 0; k < 5; k++) this.note(this.x, this.y - 40, rand(-6, 6) * 0.6 + (this.vx > 0 ? 3 : -3), rand(-9, -5), k === 2, false).grav = 0.25; }
        if (this.rolls >= 3) { this.rolls = 0; this.rolling = false; this.go('idle'); }
      }
    } else if (s === 'laser') {
      // a bandeja abre e o laser do leitor varre o chão
      if (t === 1) { SFX.charge(); this.tray = 1; }
      this.tray = 1;
      if (t === 40) {
        this.laser = this.shoot({ x: this.x, y: this.y, life: 150, keep: true, offscreenKill: false,
          hitFn: (h, pl) => h.t > 50 && pl.hurtbox.y + pl.hurtbox.h > FLOOR - 22,
          upd: (h) => { h.x = this.x - 80; h.y = this.y; },
          drawFn: (h) => { const on = h.t > 50; ctx.globalAlpha = on ? 1 : 0.3 + Math.abs(Math.sin(h.t * 0.4)) * 0.4; D.line(h.x, h.y, h.x < W / 2 ? W + 40 : -40, FLOOR - 12, on ? 18 : 3, PAL.red); if (on) D.line(h.x, h.y, h.x < W / 2 ? W + 40 : -40, FLOOR - 12, 6, PAL.pink); D.line(0, FLOOR - 12, W, FLOOR - 12, on ? 16 : 3, PAL.red); if (!on) D.text('SUBA NAS PLATAFORMAS!', W / 2, FLOOR - 50, 26, PAL.red, { outline: 5 }); } });
      }
      if (t > 40 && t < 190 && t % 25 === 0) this.note(this.x - this.R, this.y - 60, -5, rand(-2, 1), Math.random() < 0.4, false);
      if (t > 200) this.go('idle');
    }
  }
  draw() {
    const t = this.t, R = this.R;
    ctx.save();
    // caixas de som (fase 2+)
    if (this.speakers > 0) for (const sx of [70, W - 70]) {
      ctx.save(); ctx.translate(sx, FLOOR - 120 * this.speakers); const b = 1 + this.beat * 0.08; ctx.scale(b, b);
      D.rrect(-55, -110, 110, 220, 14, '#5a3b2a', 5); D.circle(0, -50, 34, PAL.ink, 4); D.circle(0, -50, 14, PAL.grey, 3); D.circle(0, 45, 44, PAL.ink, 4); D.circle(0, 45, 18, PAL.grey, 3);
      ctx.restore();
    }
    if (this.phase === 2) D.shadow(this.x, FLOOR + 4, R, 0.3);
    ctx.translate(this.x, this.y);
    // fones de ouvido (DJ)
    if (!this.rolling) { ctx.beginPath(); ctx.arc(0, -10, R * 1.05, Math.PI * 1.1, Math.PI * 1.9); ctx.lineWidth = 16; ctx.strokeStyle = PAL.ink; ctx.stroke(); ctx.lineWidth = 9; ctx.strokeStyle = PAL.red; ctx.stroke(); D.rrect(-R * 1.05, -40, 30, 60, 12, PAL.red, 4); D.rrect(R * 1.05 - 30, -40, 30, 60, 12, PAL.red, 4); }
    // disco
    ctx.save(); ctx.rotate(this.spin);
    D.circle(0, 0, R, '#d7dce0', 6);
    const g = ctx.createLinearGradient(-R, -R, R, R);
    g.addColorStop(0, 'rgba(255,120,160,0.35)'); g.addColorStop(0.35, 'rgba(120,200,255,0.35)'); g.addColorStop(0.7, 'rgba(255,230,120,0.35)'); g.addColorStop(1, 'rgba(160,255,170,0.3)');
    D.circle(0, 0, R - 4, g, 0);
    ctx.strokeStyle = 'rgba(27,20,16,0.2)'; ctx.lineWidth = 2; for (let r = R * 0.45; r < R; r += 9) { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }
    D.line(R * 0.3, -R * 0.3, R * 0.85, -R * 0.4, 4, 'rgba(255,255,255,0.6)');
    ctx.restore();
    // rosto (não gira)
    const look = this.target().x < this.x ? -0.8 : 0.8;
    D.circle(0, 0, R * 0.38, PAL.cream, 5);
    D.circle(0, 0, R * 0.1, '#2b2018', 3);
    D.pieEye(-R * 0.42, -R * 0.35, R * 0.17, R * 0.21, look, 0.2, (t % 140 > 134) ? 1 : 0, -1);
    D.pieEye(R * 0.42, -R * 0.35, R * 0.17, R * 0.21, look, 0.2, (t % 140 > 134) ? 1 : 0, 1);
    D.mouth(0, R * 0.45, R * 0.7, this.mouth + this.beat * 0.3, 0.8, true);
    // óculos escuros de DJ na fase 2+
    if (this.phase >= 1 && !this.rolling) { D.rrect(-R * 0.7, -R * 0.52, R * 0.55, R * 0.32, 10, PAL.ink, 3); D.rrect(R * 0.15, -R * 0.52, R * 0.55, R * 0.32, 10, PAL.ink, 3); D.line(-R * 0.15, -R * 0.4, R * 0.15, -R * 0.4, 5); }
    // bandeja do leitor
    if (this.tray > 0.05) { D.rrect(-R * 0.9 - this.tray * 40, R * 0.65, R * 1.2, 24, 6, PAL.lightgrey, 4); D.circle(-R * 0.7 - this.tray * 40, R * 0.77, 6, PAL.red, 2); }
    // luvas de DJ
    if (!this.rolling) { D.glove(-R - 30, 40 + this.beat * 10, 1.8, Math.PI + 0.3, false); D.glove(R + 30, 40 - this.beat * 10, 1.8, -0.3, false); }
    ctx.restore();
  }
}

BOSSES.push({
  id: 'cdrom', order: 5, name: 'DJ CD-ROM', short: 'DJ CD-ROM', area: 'Leitor de Mídia', title: '"Essa faixa vai te arranhar!"', par: 135,
  song: { name: 'b5', bpm: 192, key: 7, swing: 0.68, seed: 505, lead: 'xylo', mood: 'happy', prog: [[0, '6'], [9, 'm7'], [2, 'm7'], [7, '9'], [0, '6'], [9, 'm7'], [2, 'm7'], [7, '9'], [5, 'maj7'], [5, 'm6'], [4, 'm7'], [9, '7'], [2, 'm7'], [7, '7'], [0, '6'], [7, '7']] },
  create: (a) => new CDBoss(a),
  platforms: () => [{ x: 230, y: 470, w: 180, col: '#7a4b9a' }, { x: 560, y: 400, w: 150, col: '#7a4b9a' }],
  makeBg() {
    return BossKit.cache(() => {
      // palco de clube de jazz: cortina, holofotes, piso xadrez
      ctx.fillStyle = '#4a2338'; ctx.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 70) { ctx.fillStyle = x % 140 ? '#5c2b45' : '#441f33'; ctx.fillRect(x, 0, 70, FLOOR); }
      ctx.save(); ctx.globalAlpha = 0.18; for (const lx of [200, 640, 1080]) { ctx.beginPath(); ctx.moveTo(lx - 30, 0); ctx.lineTo(lx - 220, FLOOR); ctx.lineTo(lx + 220, FLOOR); ctx.lineTo(lx + 30, 0); ctx.fillStyle = '#ffe9a8'; ctx.fill(); } ctx.restore();
      ctx.fillStyle = '#7a1f2b'; ctx.fillRect(0, 0, W, 60); for (let i = 0; i < 18; i++) D.ellipse(i * 76 + 38, 60, 40, 18, '#7a1f2b', 0);
      D.text('♪  RÁDIO BITS  ♪', W / 2, 120, 46, PAL.yellow, { outline: 8 });
      ctx.fillStyle = '#1f1410'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
      for (let x = 0, k = 0; x < W; x += 46, k++) for (let y = FLOOR, j = 0; y < H; y += 23, j++) if ((k + j) % 2) { ctx.fillStyle = PAL.cream; ctx.fillRect(x, y, 46, 23); }
      D.line(0, FLOOR, W, FLOOR, 7);
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  drawFront(a) {
    const b = a.boss;
    if (b && b.state === 'scratch' && b.st < 45) { ctx.save(); ctx.globalAlpha = 0.18 + Math.abs(Math.sin(b.st * 0.3)) * 0.15; ctx.fillStyle = PAL.red; ctx.fillRect(0, b.scrY - 18, W, 36); ctx.restore(); BossKit.arrowWarn(W - 60, b.scrY, b.st, Math.PI / 2); }
  },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.48, s * 0.48);
    ctx.save(); ctx.rotate(t * 0.05); D.circle(0, 0, 110, '#d7dce0', 9); ctx.restore();
    D.circle(0, 0, 44, PAL.cream, 8); D.pieEye(-44, -38, 18, 22, 0, 0, 0, -1); D.pieEye(44, -38, 18, 22, 0, 0, 0, 1); D.mouth(0, 50, 70, 0.6, 0.8, true);
    ctx.restore();
  },
});

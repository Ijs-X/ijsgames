'use strict';
// ============================================================================
// CHEFÃO 1 — LIXEIRA RANZINZA (Área de Trabalho)
// ============================================================================
// ---- utilidades compartilhadas por vários chefões
const BossKit = {
  // bola de papel amassado
  paperBall(h) {
    ctx.translate(h.x, h.y); ctx.rotate(h.rot);
    const r = h.r, col = h.parry ? PAL.pink : PAL.white;
    ctx.beginPath();
    for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU, rr = r * (i % 2 ? 0.82 : 1.05); ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); }
    ctx.closePath(); D.fs(col, 3);
    D.line(-r * 0.5, -r * 0.2, r * 0.1, r * 0.1, 2); D.line(0, -r * 0.5, r * 0.3, r * 0.4, 2); D.line(-r * 0.3, r * 0.4, r * 0.4, -r * 0.1, 2);
  },
  folder(h) {
    ctx.translate(h.x, h.y); ctx.scale(h.vx > 0 ? -1 : 1, 1);
    const col = h.parry ? PAL.pink : PAL.yellow;
    D.rrect(-30, -24, 26, 12, 4, col, 3);
    D.rrect(-30, -18, 60, 40, 6, col, 4);
    D.line(-26, -6, 26, -6, 2.5);
    // olhinhos raivosos
    D.pieEye(-8, 6, 6, 7, -1, 0, 0, -1); D.pieEye(8, 6, 6, 7, -1, 0, 0, 1);
    // perninhas de corrida
    const k = Math.sin(h.t * 0.6) * 6;
    D.line(-10, 22, -14 + k, 30, 3); D.line(10, 22, 6 - k, 30, 3);
  },
  // onda de choque no chão
  shockwave(arena, x, dir, spd, opts) {
    opts = opts || {};
    return arena.addHazard(new Hazard({
      x, y: FLOOR - 18, vx: dir * (spd || 7), life: 200, w: opts.w || 34, h: opts.h || 40,
      boxFn: (h) => ({ x: h.x - h.w / 2, y: FLOOR - h.h, w: h.w, h: h.h }),
      drawFn: (h) => {
        const k = 1 + Math.sin(h.t * 0.5) * 0.1;
        ctx.translate(h.x, FLOOR);
        ctx.beginPath(); ctx.moveTo(-h.w * 0.7, 0); ctx.quadraticCurveTo(-h.w * 0.3, -h.h * 1.2 * k, 0, -h.h * k); ctx.quadraticCurveTo(h.w * 0.3, -h.h * 1.2 * k, h.w * 0.7, 0); ctx.closePath();
        D.fs(opts.col || PAL.cream, 4);
        if (h.t % 4 === 0) FX.dust(h.x, FLOOR, 1, -Math.sign(h.vx));
      },
    }));
  },
  // aviso piscante (ex.: sombra antes de cair algo)
  warnMark(x, y, w, t) {
    ctx.save(); ctx.globalAlpha = 0.25 + Math.abs(Math.sin(t * 0.3)) * 0.35;
    ctx.fillStyle = PAL.ink; ctx.beginPath(); ctx.ellipse(x, y, w, w * 0.2, 0, 0, TAU); ctx.fill(); ctx.restore();
  },
  arrowWarn(x, y, t, dir) {
    ctx.save(); ctx.globalAlpha = 0.5 + Math.abs(Math.sin(t * 0.4)) * 0.5;
    ctx.translate(x, y); if (dir) ctx.rotate(dir);
    D.poly([-14, -20, 14, -20, 14, 0, 26, 0, 0, 26, -26, 0, -14, 0], PAL.red, 4);
    ctx.restore();
  },
  // fileira de "nuvens" de papel amassado ao fundo, desenho padrão de chão
  floorStrip(col, line) {
    ctx.fillStyle = col; ctx.fillRect(0, FLOOR, W, H - FLOOR);
    D.line(0, FLOOR, W, FLOOR, 6);
    if (line) { ctx.save(); ctx.globalAlpha = 0.25; for (let x = 0; x < W; x += 80) D.line(x, FLOOR + 10, x + 40, H, 3); ctx.restore(); }
  },
  // fábrica de fundo cacheado: desenha uma vez num canvas
  cache(fn) {
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    ctxSwap(c.getContext('2d'), fn);
    return c;
  },
};

class LixeiraBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 1750, x: W - 250, y: FLOOR, phaseAt: [0.66, 0.33], transLen: 110 });
    this.lid = 0; this.lidT = 0; this.sq = 1; this.mouth = 0.1; this.eyes = 0; this.air = 0; this.vx = 0; this.vy = 0;
    this.throwN = 0; this.flip = 0; this.hoverX = W / 2; this.diveT = 0; this.angry = 0;
  }
  boxes() {
    if (this.phase < 2) return [{ box: { x: this.x - 95, y: this.y - 270 + this.air, w: 190, h: 250 } }];
    return [{ box: { x: this.x - 95, y: this.y - 120, w: 190, h: 200 } }];
  }
  harmBoxes() {
    if (this.phase < 2) return [{ x: this.x - 80, y: this.y - 240 + this.air, w: 160, h: 230 }];
    return [{ x: this.x - 85, y: this.y - 110, w: 170, h: 180 }];
  }
  intro() {
    // tampa abre e fecha resmungando
    this.lid = Math.max(0, Math.sin(this.introT * 0.15)) * 0.6; this.mouth = 0.3 + Math.sin(this.introT * 0.3) * 0.3;
    if (this.introT === 20) FX.textPop(this.x, this.y - 330, 'HUMPF!', PAL.cream, 40);
  }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 340, 'CHEGA!', PAL.red, 48);
    if (n === 2) { FX.textPop(this.x, this.y - 340, 'ESVAZIAR LIXEIRA!', PAL.red, 44); this.hoverX = this.x; }
  }
  transUpdate() {
    this.mouth = 0.8; this.angry = 1;
    if (this.phase === 2) {
      // vira de cabeça pra baixo e sobe
      const k = 1 - this.trans / this.transLen;
      this.flip = easeInOut(Math.min(1, k * 1.4)) * Math.PI;
      this.y = lerp(FLOOR, 250, easeInOut(k));
      if (this.trans % 5 === 0) { FX.add({ x: this.x + rand(-60, 60), y: this.y + 40, vx: rand(-4, 4), vy: rand(-2, 3), g: 0.3, life: 50, size: 16, type: 'paper', vr: rand(-0.3, 0.3) }); SFX.paper(); }
    } else {
      this.sq = 1 + Math.sin(this.trans * 0.5) * 0.08;
      if (this.trans % 8 === 0) FX.burst(this.x, this.y - 280, 3, { type: 'puff', col: PAL.lightgrey, min: 1, max: 3, life0: 30, life1: 40, s0: 12, s1: 20 });
    }
  }
  think() {
    const p = this.target();
    this.mouth = lerp(this.mouth, 0.1, 0.1); this.lid = lerp(this.lid, 0, 0.1); this.sq = lerp(this.sq, 1, 0.15);
    if (this.phase < 2) this.groundThink(p); else this.airThink(p);
  }
  groundThink(p) {
    const s = this.state, t = this.st;
    if (s === 'idle') {
      if (t > (this.phase ? 40 : 60)) {
        const opts = this.phase === 0 ? ['papers', 'folders', 'stomp'] : ['papers', 'ghosts', 'folders', 'rain', 'stomp'];
        let pick = choose(opts); if (pick === this.lastAtk) pick = choose(opts);
        this.lastAtk = pick; this.go(pick);
      }
    } else if (s === 'papers') {
      const n = this.phase ? 5 : 4;
      if (t % 24 === 10 && t < n * 24) {
        this.lid = 0.9; this.mouth = 0.8; SFX.paper();
        const tx = p.x + rand(-40, 40), dx = tx - (this.x - 40), T = rand(48, 62);
        const vy = -11 - rand(0, 3);
        const g = (2 * (FLOOR - 20 - (this.y - 300) - vy * T)) / (T * T);
        this.throwN++;
        this.shoot({ x: this.x - 40, y: this.y - 300, vx: dx / T, vy, grav: Math.max(0.2, g), r: 17, parry: this.throwN % 3 === 0, life: 300, bounce: 1, spin: rand(-0.2, 0.2),
          drawFn: BossKit.paperBall,
          upd: (h) => { if (h.y > FLOOR - h.r && h.vy > 0) { if (h.bounce-- > 0) { h.vy *= -0.55; h.y = FLOOR - h.r; SFX.land(); } else h.kill(this.arena, false); } } });
      }
      if (t > n * 24 + 40) this.go('idle');
    } else if (s === 'folders') {
      const n = this.phase ? 4 : 3;
      if (t % 40 === 12 && t < n * 40) {
        this.mouth = 1; SFX.whistle();
        const high = Math.random() < 0.45;
        this.shoot({ x: this.x - 100, y: high ? FLOOR - 92 : FLOOR - 26, vx: -(6.5 + this.phase), r: 22, parry: Math.random() < 0.25, life: 400,
          boxFn: (h) => ({ x: h.x - 28, y: h.y - 22, w: 56, h: 44 }), drawFn: BossKit.folder, shootable: true, hp: 10,
          onDeath: (h, a, quiet) => { if (!quiet) { FX.burst(h.x, h.y, 6, { type: 'paper', col: PAL.white, g: 0.3, min: 2, max: 5 }); SFX.paper(); } } });
      }
      if (t > n * 40 + 30) this.go('idle');
    } else if (s === 'stomp') {
      // agacha, pula e esmaga o chão soltando ondas
      if (t < 30) { this.sq = 1 - (t / 30) * 0.2; }
      else if (t === 30) { this.vy = -17; this.vx = clamp((p.x - this.x) / 46, -9, 9) * 0.6; SFX.boing(); }
      else if (t > 30) {
        this.vy += 0.75; this.air += this.vy; this.x += this.vx;
        this.x = clamp(this.x, 220, W - 140);
        if (this.air >= 0 && t > 35) {
          this.air = 0; this.vy = 0; this.vx = 0; this.sq = 1.35; SFX.thud(); FX.shake(12);
          FX.dust(this.x - 80, FLOOR, 8, -1); FX.dust(this.x + 80, FLOOR, 8, 1);
          BossKit.shockwave(this.arena, this.x - 90, -1, 7.5);
          if (this.phase) BossKit.shockwave(this.arena, this.x + 90, 1, 7.5);
          this.go('walkback');
        }
      }
    } else if (s === 'walkback') {
      const home = W - 250;
      this.x = lerp(this.x, home, 0.04);
      if (t > 50) { this.x = Math.round(this.x); this.go('idle'); }
    } else if (s === 'ghosts') {
      // arquivos deletados que voltam pra assombrar
      if (t === 10) { this.lid = 1.1; this.mouth = 1; FX.textPop(this.x, this.y - 330, 'BUUU!', PAL.cream, 36); }
      if (t % 34 === 12 && t < 90) {
        this.lid = 1.1; SFX.whistle();
        const pk = Math.random() < 0.3;
        this.shoot({ x: this.x - 30, y: this.y - 300, vx: rand(-5, -2), vy: -4, r: 20, life: 520, shootable: true, target: true, hp: 6, parry: pk,
          boxFn: (h) => ({ x: h.x - 18, y: h.y - 22, w: 36, h: 44 }),
          upd: (h, a) => { const q = this.nearest(h.x, h.y); const ang = angTo(h.x, h.y, q.x, q.y - 40); h.vx = lerp(h.vx, Math.cos(ang) * 2.6, 0.04); h.vy = lerp(h.vy, Math.sin(ang) * 2.6, 0.04) + Math.sin(h.t * 0.1) * 0.1; },
          drawFn: (h) => {
            ctx.translate(h.x, h.y + Math.sin(h.t * 0.12) * 3); ctx.globalAlpha = 0.9;
            ctx.beginPath(); ctx.moveTo(-18, 22); ctx.lineTo(-18, -22); ctx.lineTo(8, -22); ctx.lineTo(18, -12);
            for (let i = 0; i <= 4; i++) ctx.lineTo(18 - i * 9, 22 - (i % 2) * 7);
            ctx.closePath(); D.fs(h.parry ? PAL.pink : h.flash > 0 ? PAL.yellow : '#e7f0f4', 3);
            D.pieEye(-6, -4, 5, 7, -0.5, 0, 0); D.pieEye(7, -4, 5, 7, -0.5, 0, 0); D.mouth(0, 9, 12, 0.5, -0.3, false, false);
            if (h.flash > 0) h.flash--;
          },
          onDeath: (h, a, quiet) => { if (!quiet) { FX.pop(h.x, h.y, PAL.white); SFX.pop(); } } });
      }
      if (t > 140) this.go('idle');
    } else if (s === 'rain') {
      // tampa voa pra cima e chove papel
      if (t < 20) { this.lid = t / 20 * 1.4; }
      if (t === 20) { SFX.paper(); FX.textPop(this.x, this.y - 340, 'LIXO PRA TODO LADO!', PAL.cream, 30); }
      if (t > 30 && t < 150 && t % 13 === 0) {
        const x = rand(60, W - 320);
        this.shoot({ x, y: -30, vy: 2, grav: 0.18, r: 15, spin: rand(-0.15, 0.15), parry: Math.random() < 0.12, life: 300, drawFn: BossKit.paperBall,
          upd: (h) => { if (h.y > FLOOR - h.r) h.kill(this.arena, false); } });
      }
      if (t > 170) this.go('idle');
    }
  }
  airThink(p) {
    const s = this.state, t = this.st;
    this.flip = Math.PI;
    if (s === 'idle') {
      this.y = lerp(this.y, 250 + Math.sin(this.t * 0.04) * 20, 0.1);
      this.x = lerp(this.x, this.hoverX, 0.03);
      if (t % 70 === 0) this.hoverX = clamp(p.x + rand(-200, 200), 160, W - 160);
      // despejando lixo enquanto flutua
      if (t % 34 === 0) {
        this.shoot({ x: this.x + rand(-60, 60), y: this.y + 70, vy: 1, grav: 0.22, r: 15, spin: rand(-0.2, 0.2), parry: Math.random() < 0.18, life: 300, drawFn: BossKit.paperBall,
          upd: (h) => { if (h.y > FLOOR - h.r) h.kill(this.arena, false); } });
      }
      if (t > 150) this.go(Math.random() < 0.55 ? 'dive' : 'sweep');
    } else if (s === 'dive') {
      // marca no chão, mergulha e cria ondas
      if (t === 1) { this.diveX = clamp(p.x, 140, W - 140); SFX.whistle(); }
      if (t < 50) { this.x = lerp(this.x, this.diveX, 0.12); this.y = lerp(this.y, 200, 0.1); this.sq = 1 + Math.sin(t * 0.8) * 0.05; }
      else if (t < 80) { this.y = Math.min(FLOOR - 80, this.y + (t - 50) * 1.6); }
      else if (t === 80) { this.y = FLOOR - 80; SFX.thud(); FX.shake(14); FX.dust(this.x, FLOOR, 10); BossKit.shockwave(this.arena, this.x - 80, -1, 8); BossKit.shockwave(this.arena, this.x + 80, 1, 8); }
      else if (t > 110) { this.y = lerp(this.y, 250, 0.08); if (t > 150) this.go('idle'); }
    } else if (s === 'sweep') {
      // giro de tornado: atravessa a tela despejando papel em leque
      if (t === 1) { this.sweepDir = this.x > W / 2 ? -1 : 1; SFX.charge(); }
      if (t < 40) this.y = lerp(this.y, 180, 0.1);
      else if (t < 160) {
        this.x += this.sweepDir * 7.5;
        if (this.x < 160 || this.x > W - 160) { this.sweepDir *= -1; }
        if (t % 18 === 0) for (let k = -1; k <= 1; k += 2) this.shoot({ x: this.x, y: this.y + 60, vx: k * 2.5, vy: 2, grav: 0.2, r: 14, spin: 0.2, parry: k === 0 && Math.random() < 0.3, life: 300, drawFn: BossKit.paperBall, upd: (h) => { if (h.y > FLOOR - h.r) h.kill(this.arena, false); } });
      } else { this.hoverX = this.x; this.go('idle'); }
    }
  }
  idleAnim() { this.mouth = lerp(this.mouth, 0.1, 0.1); }
  draw() {
    const t = this.t;
    ctx.save();
    if (this.phase < 2 || this.trans > 0 && this.phase === 2 && this.flip < 0.1) {
      D.shadow(this.x, FLOOR + 4, 110 - Math.min(60, -this.air * 0.3), 0.3);
    } else {
      // sombra no chão mostrando onde está
      D.shadow(this.x, FLOOR + 4, 90, 0.2 + (this.state === 'dive' && this.st < 80 ? 0.3 : 0));
    }
    ctx.translate(this.x, this.y + this.air);
    const sq = this.sq;
    if (this.flip > 0) { ctx.translate(0, -130); ctx.rotate(this.flip); ctx.translate(0, 130); }
    ctx.scale(2 - sq, sq);
    const walk = this.state === 'walkback' ? Math.sin(t * 0.4) : 0;
    // pernas
    if (this.flip < 1) {
      D.noodle(-45, -30, -55 + walk * 10, 0, 8, 12); D.shoe(-60 + walk * 10, 2, 2, -1, PAL.brown);
      D.noodle(45, -30, 55 - walk * 10, 0, -8, 12); D.shoe(60 - walk * 10, 2, 2, 1, PAL.brown);
    }
    // braços (atrás do corpo)
    const throwA = this.state === 'papers' || this.state === 'ghosts' ? Math.sin(this.st * 0.26) : 0;
    D.noodle(-92, -180, -150 - throwA * 30, -230 - throwA * 50, 20, 12);
    D.glove(-150 - throwA * 30, -235 - throwA * 50, 2, -Math.PI / 2 - 0.3, false);
    D.noodle(92, -180, 150, -120 + Math.sin(t * 0.05) * 10, -20, 12);
    D.glove(150, -120 + Math.sin(t * 0.05) * 10, 2, 0.6, true);
    // corpo: cesto trapezoidal
    ctx.beginPath(); ctx.moveTo(-105, -260); ctx.lineTo(105, -260); ctx.lineTo(80, -18); ctx.quadraticCurveTo(0, -4, -80, -18); ctx.closePath();
    D.fs('#9db5b9', 6);
    // grade de reciclagem
    ctx.save(); ctx.clip();
    for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(i * 24, -250); ctx.lineTo(i * 19, -20); ctx.strokeStyle = 'rgba(27,20,16,0.35)'; ctx.lineWidth = 6; ctx.stroke(); }
    ctx.fillStyle = 'rgba(255,255,255,0.15)'; ctx.fillRect(-100, -260, 40, 260);
    ctx.restore();
    // faixa com símbolo de reciclar
    D.rrect(-70, -110, 140, 70, 20, PAL.cream, 4);
    for (let k = 0; k < 3; k++) { ctx.save(); ctx.translate(0, -75); ctx.rotate(k * TAU / 3 + t * 0.01); D.poly([0, -24, 14, -6, 5, -6, 5, 8, -5, 8, -5, -6, -14, -6], PAL.green, 3); ctx.restore(); }
    // rosto
    const angry = this.phase > 0 || this.state !== 'idle' ? 1 : 0;
    const look = this.target().x < this.x ? -0.8 : 0.8;
    D.pieEye(-36, -190, 26, 30, look, 0.2, (t % 200 > 192) ? 1 : 0, angry ? -1 : 0);
    D.pieEye(36, -190, 26, 30, look, 0.2, (t % 200 > 192) ? 1 : 0, angry ? 1 : 0);
    D.mouth(0, -142, 96, this.mouth, -0.5 + (this.phase ? -0.3 : 0), true);
    // borda e tampa
    D.rrect(-115, -272, 230, 24, 12, '#8aa1a6', 5);
    ctx.save(); ctx.translate(110, -268); ctx.rotate(this.lid);
    D.rrect(-230, -26, 236, 26, 12, '#b9cbce', 5); D.rrect(-140, -42, 60, 18, 8, '#8aa1a6', 4);
    ctx.restore();
    ctx.restore();
  }
}

BOSSES.push({
  id: 'lixeira', order: 1, name: 'LIXEIRA RANZINZA', short: 'Lixeira', area: 'Área de Trabalho', title: '"Quem joga fora aqui sou EU!"', par: 110,
  song: { name: 'b1', bpm: 168, key: 0, swing: 0.64, seed: 101, lead: 'brass', mood: 'happy', prog: [[0, '6'], [0, '6'], [5, '7'], [5, '7'], [0, '6'], [9, '7'], [2, '7'], [7, '7']] },
  create: (a) => new LixeiraBoss(a),
  makeBg() {
    return BossKit.cache(() => {
      // céu do papel de parede
      const g = ctx.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#8fbcc0'); g.addColorStop(1, '#d6e4cf');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(980, 120); for (let i = 0; i < 16; i++) { ctx.rotate(TAU / 16); if (i % 2) continue; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1400, -150); ctx.lineTo(1400, 150); ctx.closePath(); ctx.fillStyle = 'rgba(255,250,220,0.16)'; ctx.fill(); } ctx.restore();
      D.circle(980, 120, 70, PAL.yellow, 5);
      // colinas do papel de parede
      ctx.beginPath(); ctx.moveTo(0, 470); ctx.quadraticCurveTo(320, 330, 640, 440); ctx.quadraticCurveTo(940, 340, 1280, 450); ctx.lineTo(1280, FLOOR); ctx.lineTo(0, FLOOR); ctx.closePath(); D.fs('#7eb06a', 5);
      ctx.beginPath(); ctx.moveTo(0, 540); ctx.quadraticCurveTo(420, 450, 860, 545); ctx.quadraticCurveTo(1080, 500, 1280, 530); ctx.lineTo(1280, FLOOR); ctx.lineTo(0, FLOOR); ctx.closePath(); D.fs('#5d9a48', 5);
      // ícones gigantes da área de trabalho
      const icon = (x, y, kind, label) => {
        ctx.save(); ctx.translate(x, y);
        if (kind === 'folder') { D.rrect(-50, -46, 40, 16, 5, PAL.yellow, 4); D.rrect(-50, -36, 100, 72, 8, PAL.yellow, 5); }
        else if (kind === 'doc') { D.poly([-36, -48, 20, -48, 36, -32, 36, 48, -36, 48], PAL.white, 5); for (let i = 0; i < 4; i++) D.line(-22, -20 + i * 16, 22, -20 + i * 16, 4, PAL.lightgrey); }
        else { D.rrect(-46, -40, 92, 70, 8, PAL.lightgrey, 5); D.rrect(-36, -32, 72, 50, 4, '#5fa0d0', 4); D.rrect(-20, 30, 40, 12, 3, PAL.lightgrey, 4); }
        D.rrect(-60, 56, 120, 26, 4, 'rgba(30,60,130,0.6)', 0);
        D.text(label, 0, 69, 18, PAL.cream, { outline: 0, font: 'slab' });
        ctx.restore();
      };
      icon(110, 120, 'pc', 'Meu PC'); icon(110, 290, 'folder', 'Documentos'); icon(260, 120, 'doc', 'leiame.txt');
      // chão: barra de tarefas gigante
      ctx.fillStyle = '#c9c3b5'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
      D.line(0, FLOOR, W, FLOOR, 7);
      ctx.fillStyle = '#e9e3d5'; ctx.fillRect(0, FLOOR + 6, W, 8);
      D.rrect(20, FLOOR + 26, 170, 52, 8, PAL.cream, 5); D.text('INICIAR', 105, FLOOR + 53, 28, PAL.ink, { outline: 0 });
      for (let i = 0; i < 4; i++) D.rrect(230 + i * 150, FLOOR + 28, 130, 48, 6, '#d9d3c5', 4);
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  drawFront(a) {
    // relógio da barra de tarefas
    D.rrect(W - 170, FLOOR + 26, 150, 52, 8, PAL.cream, 5);
    const s = Math.floor(a.fightT / 60);
    D.text(String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0'), W - 95, FLOOR + 53, 28, PAL.ink, { outline: 0 });
  },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.3, s * 0.3);
    ctx.beginPath(); ctx.moveTo(-105, -130); ctx.lineTo(105, -130); ctx.lineTo(80, 110); ctx.lineTo(-80, 110); ctx.closePath(); D.fs('#9db5b9', 10);
    D.pieEye(-36, -60, 26, 30, 0, 0, 0, -1); D.pieEye(36, -60, 26, 30, 0, 0, 0, 1); D.mouth(0, -10, 90, 0.5, -0.6, true);
    D.rrect(-115, -150 - Math.abs(Math.sin(t * 0.06)) * 20, 230, 28, 12, '#b9cbce', 10);
    ctx.restore();
  },
});

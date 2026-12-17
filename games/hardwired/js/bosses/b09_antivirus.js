'use strict';
// ============================================================================
// CHEFÃO 9 — ANTIVÍRUS CORROMPIDO (Central de Segurança)
// ============================================================================
class AntivirusBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 2400, x: W - 250, y: FLOOR, phaseAt: [0.66, 0.33], transLen: 130 });
    this.shield = 0; this.sword = 0; this.mouth = 0.1; this.corrupt = 0; this.alpha = 1; this.air = 0; this.glitch = 0; this.scanY = null; this.dir = -1;
  }
  boxes() {
    if (this.alpha < 0.5) return [];
    const b = [];
    if (this.shield > 0.6) b.push({ box: { x: this.x - 150, y: this.y - 210 + this.air, w: 50, h: 200 }, mult: 0, onHit: () => { if (Audio2.gate('blk', 120)) { SFX.tick(); FX.textPop(this.x - 130, this.y - 230, 'BLOQUEADO!', PAL.cream, 22); } } });
    b.push({ box: { x: this.x - 90, y: this.y - 320 + this.air, w: 180, h: 300 } });
    return b;
  }
  harmBoxes() { if (this.alpha < 0.5) return []; return [{ x: this.x - 80, y: this.y - 310 + this.air, w: 160, h: 290 }]; }
  intro() { this.shield = Math.min(1, this.introT / 30); if (this.introT === 20) FX.textPop(this.x, this.y - 380, 'AMEAÇA DETECTADA: VOCÊS!', PAL.cream, 30); }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 380, 'INICIANDO QUARENTENA!', PAL.red, 36);
    if (n === 2) FX.textPop(this.x, this.y - 380, 'E-E-ERRO... CORROMPID0!', PAL.purple, 36);
  }
  transUpdate() {
    this.shield = lerp(this.shield, 0, 0.1); this.glitch = this.phase === 2 ? 1 : 0.3;
    if (this.phase === 2) this.corrupt = Math.min(1, this.corrupt + 0.01);
    if (this.trans % 9 === 0) SFX.zap();
    this.air = lerp(this.air, 0, 0.1); this.alpha = 1;
  }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.mouth = lerp(this.mouth, 0.1, 0.1); this.sword = lerp(this.sword, 0, 0.12); this.glitch = Math.max(0, this.glitch - 0.04);
    this.dir = p.x < this.x ? -1 : 1;
    if (this.phase === 2) this.corrupt = Math.min(1, this.corrupt + 0.01);
    if (s !== 'guard') this.shield = lerp(this.shield, 0.4, 0.05);
    if (s === 'idle') {
      this.alpha = lerp(this.alpha, 1, 0.2);
      if (t > (this.phase === 2 ? 30 : 50)) {
        const opts = this.phase === 0 ? ['slash', 'scan', 'guard'] : this.phase === 1 ? ['cage', 'missiles', 'slash', 'guard', 'scan'] : ['teleport', 'glitchy', 'plunge', 'slash', 'missiles'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'slash') {
      // golpe de espada: meia-lua pelo chão (pule) ou alta (agache)
      const n = this.phase ? 3 : 2;
      if (t % 40 === 20 && t < n * 40) {
        const high = Math.random() < 0.4; this.sword = 1; this.mouth = 0.8; SFX.whistle(); FX.shake(4);
        this.shoot({ x: this.x + this.dir * 110, y: high ? FLOOR - 104 : FLOOR - 36, vx: this.dir * 9, r: 20, life: 200, parry: Math.random() < 0.2, dir: this.dir,
          boxFn: (h) => ({ x: h.x - 20, y: h.y - 34, w: 40, h: 68 }),
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.scale(h.dir, 1); ctx.beginPath(); ctx.arc(-30, 0, 46, -1.1, 1.1); ctx.arc(-44, 0, 40, 1.0, -1.0, true); ctx.closePath(); D.fs(h.parry ? PAL.pink : this.corrupt > 0.5 ? '#b583e0' : '#9be7c4', 4); } });
      }
      if (t > n * 40 + 30) this.go('idle');
    } else if (s === 'scan') {
      // linha de varredura desce do teto até a altura de agachar
      if (t === 1) { this.scanY = 60; SFX.charge(); FX.textPop(W / 2, 120, 'ESCANEANDO... AGACHE!', PAL.cream, 30); }
      if (t > 30) this.scanY = Math.min(FLOOR - 46, this.scanY + 6);
      if (t > 30) for (const pl of this.players()) { const hb = pl.hurtbox; if (hb.y < this.scanY + 6 && hb.y + hb.h > this.scanY - 6 && hb.x < this.x - 100) pl.hurt(this.arena); }
      if (t > 190) { this.scanY = null; this.go('idle'); }
    } else if (s === 'guard') {
      // escudo erguido: só a cabeça leva dano; atira vacinas em arco
      this.shield = lerp(this.shield, 1, 0.2);
      if (t % 30 === 15 && t < 140) {
        const x0 = this.x - 40, y0 = this.y - 330, T = 55, tx = p.x + rand(-60, 60), vy = -12, g = (2 * (FLOOR - 16 - y0 - vy * T)) / (T * T);
        SFX.pop();
        this.shoot({ x: x0, y: y0, vx: (tx - x0) / T, vy, grav: g, r: 14, life: 300, parry: Math.random() < 0.3,
          upd: (h) => { if (h.y > FLOOR - 14) h.kill(this.arena, false); },
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(Math.atan2(h.vy, h.vx)); D.rrect(-16, -7, 28, 14, 4, h.parry ? PAL.pink : '#cfe9f2', 3); D.line(12, 0, 24, 0, 3); D.rrect(-22, -9, 6, 18, 2, PAL.grey, 2); } });
      }
      if (t > 170) this.go('idle');
    } else if (s === 'cage') {
      // gaiolas de quarentena caem sobre os jogadores
      if (t === 1) { this.cageX = this.players().map((pl) => pl.x); SFX.charge(); }
      if (t < 45) this.cageX = this.cageX.map((x, i) => lerp(x, (this.players()[i] || p).x, 0.08));
      if (t === 45) for (const cx of this.cageX) {
        this.shoot({ x: cx, y: -200, vy: 18, life: 200, keep: false, offscreenKill: false, landed: false,
          boxFn: (h) => ({ x: h.x - 60, y: h.y - 150, w: 120, h: 150 }),
          upd: (h) => { if (h.y >= FLOOR) { h.y = FLOOR; h.vy = 0; if (!h.landed) { h.landed = true; h.harm = false; SFX.thud(); FX.shake(8); FX.dust(h.x, FLOOR, 8); } } if (h.landed && h.t > 120) { h.y -= 8; } },
          drawFn: (h) => { ctx.translate(h.x, h.y); D.rrect(-64, -158, 128, 18, 6, PAL.red, 4); for (let i = 0; i < 6; i++) D.line(-56 + i * 22.4, -140, -56 + i * 22.4, 0, 7, PAL.lightgrey); D.line(-62, -2, 62, -2, 8); D.text('QUARENTENA', 0, -149, 13, PAL.cream, { outline: 0 }); } });
      }
      if (t > 120) this.go('idle');
    } else if (s === 'missiles') {
      if (t % 26 === 5 && t < 110) {
        SFX.whistle();
        const side = Math.random() < 0.5 ? -1 : 1;
        this.shoot({ x: this.x, y: this.y - 300, vx: side * 3, vy: -7, r: 16, life: 300, shootable: true, hp: 6, parry: Math.random() < 0.25, sp: 5,
          upd: (h) => { const q = this.nearest(h.x, h.y); const want = angTo(h.x, h.y, q.x, q.y - 40); const cur = Math.atan2(h.vy, h.vx); let da = want - cur; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; const na = cur + clamp(da, -0.045, 0.045); h.sp = Math.min(8, h.sp + 0.05); h.vx = Math.cos(na) * h.sp; h.vy = Math.sin(na) * h.sp; if (h.t % 3 === 0) FX.add({ x: h.x, y: h.y, life: 14, size: 6, type: 'puff', col: PAL.cream }); },
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(Math.atan2(h.vy, h.vx)); D.rrect(-18, -8, 30, 16, 6, h.parry ? PAL.pink : '#cfe9f2', 3); D.line(12, 0, 26, 0, 3); D.poly([-18, -8, -26, -14, -22, 0, -26, 14, -18, 8], PAL.red, 2); } });
      }
      if (t > 140) this.go('idle');
    } else if (s === 'teleport') {
      // some em glitch e reaparece em outro lugar atirando blocos
      if (t < 20) { this.alpha = 1 - t / 20; this.glitch = 1; }
      if (t === 20) { this.x = choose([220, W / 2, W - 220].filter((x) => Math.abs(x - p.x) > 200)) || W - 220; SFX.zap(); }
      if (t > 20 && t < 40) { this.alpha = (t - 20) / 20; this.glitch = 1; }
      if (t === 40) this.go('glitchy');
    } else if (s === 'glitchy') {
      if (t % 12 === 2 && t < 84) {
        const a = angTo(this.x, this.y - 200, p.x, p.y - 40) + rand(-0.4, 0.4);
        SFX.zap();
        this.shoot({ x: this.x, y: this.y - 200, vx: Math.cos(a) * 6.5, vy: Math.sin(a) * 6.5, r: 14, life: 260, parry: Math.random() < 0.2,
          boxFn: (h) => ({ x: h.x - 14, y: h.y - 14, w: 28, h: 28 }),
          drawFn: (h) => { const c = h.parry ? PAL.pink : choose(['#b583e0', '#5fbf5f', '#e05f9f']); ctx.fillStyle = PAL.ink; ctx.fillRect(h.x - 16, h.y - 16, 32, 32); ctx.fillStyle = c; ctx.fillRect(h.x - 12 + rand(-3, 3), h.y - 12, 24, 24); } });
      }
      if (t > 110) this.go('idle');
    } else if (s === 'plunge') {
      // teleporta em cima do jogador e crava a espada no chão
      if (t < 15) { this.alpha = 1 - t / 15; this.glitch = 1; }
      if (t === 15) { this.x = clamp(p.x, 120, W - 120); this.air = -420; SFX.zap(); }
      if (t > 15 && t < 55) { this.alpha = Math.min(1, (t - 15) / 10); this.x = lerp(this.x, clamp(p.x, 120, W - 120), 0.05); }
      if (t >= 55 && this.air < 0) { this.air = Math.min(0, this.air + 30); if (this.air === 0) { SFX.thud(); FX.shake(14); BossKit.shockwave(this.arena, this.x - 90, -1, 9, { col: '#b583e0' }); BossKit.shockwave(this.arena, this.x + 90, 1, 9, { col: '#b583e0' }); } }
      if (t > 110) { this.go('idle'); }
    }
  }
  draw() {
    const t = this.t, c = this.corrupt;
    if (this.alpha < 0.02) return;
    ctx.save();
    ctx.globalAlpha = this.alpha;
    D.shadow(this.x, FLOOR + 4, 110, 0.3 * (this.air < -50 ? 0.5 : 1));
    if (this.air < -50 && this.state === 'plunge') BossKit.warnMark(this.x, FLOOR + 4, 100, t);
    const gx = this.glitch > 0.3 ? rand(-10, 10) * this.glitch : 0;
    ctx.translate(this.x + gx, this.y + this.air);
    ctx.scale(this.dir < 0 ? 1 : -1, 1);
    const metal = c > 0.5 ? '#6b4a8a' : '#4f8f7a', trim = c > 0.5 ? '#2a1a3a' : '#e9d38a';
    // pernas com grevas
    D.noodle(-35, -60, -45, 0, 6, 14); D.shoe(-50, 2, 2.2, -1, metal);
    D.noodle(35, -60, 45, 0, -6, 14); D.shoe(50, 2, 2.2, 1, metal);
    // corpo (armadura)
    D.rrect(-80, -230, 160, 180, 40, metal, 6);
    D.rrect(-80, -230, 160, 30, 15, trim, 5);
    // escudo com cruz
    // capacete/rosto
    D.circle(0, -280, 70, metal, 6);
    D.rrect(-50, -300, 100, 50, 14, '#1a1414', 4);
    const eyeCol = c > 0.5 ? '#ff4fd8' : '#7fffb0';
    D.ellipse(-20, -276, 14, 9, eyeCol, 3); D.ellipse(20, -276, 14, 9, eyeCol, 3);
    D.poly([-12, -350, 0, -390, 12, -350], PAL.red, 4); // penacho
    // braço da espada (atrás)
    const sw = this.sword;
    ctx.save(); ctx.translate(60, -190); ctx.rotate(-1.2 + sw * 2.4);
    D.noodle(0, 0, 0, 60, 0, 12); D.rrect(-8, 60, 16, 26, 4, trim, 3); D.rrect(-28, 82, 56, 12, 4, trim, 3);
    D.poly([-10, 94, 10, 94, 6, 230, 0, 250, -6, 230], c > 0.5 ? '#c9a3ff' : '#e8f4f8', 4);
    ctx.restore();
    // escudo (na frente)
    ctx.save(); ctx.translate(-100 - this.shield * 30, -120 - this.shield * 20);
    ctx.beginPath(); ctx.moveTo(-40, -90); ctx.lineTo(40, -90); ctx.lineTo(40, 20); ctx.quadraticCurveTo(0, 90, -40, 20); ctx.closePath(); D.fs(trim, 6);
    D.rrect(-10, -70, 20, 110, 4, PAL.red, 3); D.rrect(-30, -35, 60, 20, 4, PAL.red, 3);
    ctx.restore();
    if (c > 0) { ctx.globalAlpha = this.alpha * c * 0.6; for (let i = 0; i < 6; i++) { ctx.fillStyle = choose(['#ff4fd8', '#5fbf5f', '#b583e0']); ctx.fillRect(rand(-90, 90), rand(-360, -20), rand(10, 50), rand(4, 12)); } }
    ctx.restore();
  }
  drawFront() {
    if (this.scanY != null) {
      ctx.save();
      ctx.globalAlpha = 0.2; ctx.fillStyle = '#7fffb0'; ctx.fillRect(0, 0, this.x - 100, this.scanY);
      ctx.globalAlpha = 1; D.line(0, this.scanY, this.x - 100, this.scanY, 12, PAL.ink); D.line(0, this.scanY, this.x - 100, this.scanY, 6, this.corrupt > 0.5 ? '#ff4fd8' : '#7fffb0');
      ctx.restore();
    }
    if (this.state === 'cage' && this.st < 45 && this.cageX) for (const cx of this.cageX) { BossKit.warnMark(cx, FLOOR + 4, 70, this.st); BossKit.arrowWarn(cx, 50, this.st); }
    // fatias de glitch na tela (fase 3)
    if (this.corrupt > 0.5 && Math.random() < 0.06) {
      const y = rand(0, H - 40), h = rand(8, 30);
      try { ctx.drawImage(canvas, 0, (y * VIEW.scale + VIEW.oy), canvas.width, h * VIEW.scale, rand(-20, 20), y, W, h); } catch (e) {}
    }
  }
}

BOSSES.push({
  id: 'antivirus', order: 9, name: 'ANTIVÍRUS CORROMPIDO', short: 'Antivírus', area: 'Central de Segurança', title: '"Escaneando... você é o problema."', par: 150,
  song: { name: 'b9', bpm: 168, key: 8, swing: 0.56, seed: 909, lead: 'brass', mood: 'minor', prog: [[0, 'm'], [10, '7'], [8, 'maj7'], [7, '7'], [0, 'm'], [5, 'm'], [7, '7'], [7, 'aug'], [5, 'm6'], [0, 'm'], [2, 'dim'], [7, '7'], [8, 'maj7'], [5, 'm6'], [7, '7'], [0, 'm']] },
  create: (a) => new AntivirusBoss(a),
  platforms: () => [{ x: 180, y: 460, w: 170, col: '#4f8f7a' }, { x: 500, y: 380, w: 150, col: '#4f8f7a' }],
  makeBg() {
    return BossKit.cache(() => {
      // fortaleza digital: muralhas, bandeiras com escudo
      ctx.fillStyle = '#2a4a5a'; ctx.fillRect(0, 0, W, H);
      const g = ctx.createLinearGradient(0, 0, 0, FLOOR); g.addColorStop(0, '#3a6a7a'); g.addColorStop(1, '#a9c7c4'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, FLOOR);
      ctx.fillStyle = '#5b6b72'; ctx.fillRect(0, 300, W, FLOOR - 300);
      for (let x = 0; x < W; x += 80) { ctx.fillRect(x, 260, 50, 40); }
      D.line(0, 300, W, 300, 5);
      ctx.save(); ctx.globalAlpha = 0.3; for (let y = 320; y < FLOOR; y += 40) for (let x = (y / 40 % 2) * 40; x < W; x += 80) ctx.strokeRect(x, y, 80, 40); ctx.restore();
      for (const fx of [180, 640, 1100]) { D.line(fx, 140, fx, 300, 6); ctx.beginPath(); ctx.moveTo(fx, 140); ctx.lineTo(fx + 80, 160); ctx.lineTo(fx, 190); ctx.closePath(); D.fs(PAL.red, 4); D.circle(fx + 26, 164, 10, '#e9d38a', 2); }
      ctx.fillStyle = '#3d4a50'; ctx.fillRect(0, FLOOR, W, H - FLOOR); D.line(0, FLOOR, W, FLOOR, 7);
      for (let x = 0; x < W; x += 100) D.rrect(x + 8, FLOOR + 16, 84, 26, 4, '#4f5d64', 3);
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.42, s * 0.42);
    ctx.beginPath(); ctx.moveTo(-90, -110); ctx.lineTo(90, -110); ctx.lineTo(90, 20); ctx.quadraticCurveTo(0, 130, -90, 20); ctx.closePath(); D.fs('#4f8f7a', 9);
    D.rrect(-14, -90, 28, 150, 5, PAL.red, 6); D.rrect(-60, -40, 120, 28, 5, PAL.red, 6);
    D.ellipse(-30, -60, 14, 9, '#7fffb0', 5); D.ellipse(30, -60, 14, 9, '#7fffb0', 5);
    ctx.restore();
  },
});

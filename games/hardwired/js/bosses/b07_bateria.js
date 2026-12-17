'use strict';
// ============================================================================
// CHEFÃO 7 — BATERIA VICIADA (Notebook)
// ============================================================================
class BateriaBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 2200, x: W - 230, y: FLOOR, phaseAt: [0.66, 0.33], transLen: 120 });
    this.mouth = 0.2; this.air = 0; this.vy = 0; this.vx = 0; this.dark = 0; this.sq = 1; this.zap = 0; this.home = W - 230;
    this.darkC = document.createElement('canvas'); this.darkC.width = W; this.darkC.height = H;
  }
  boxes() { return [{ box: { x: this.x - 85, y: this.y - 300 + this.air, w: 170, h: 290 } }]; }
  harmBoxes() { return [{ x: this.x - 75, y: this.y - 290 + this.air, w: 150, h: 280 }]; }
  intro() { this.zap = this.introT % 20 < 4 ? 1 : 0; if (this.introT === 20) { FX.textPop(this.x, this.y - 360, 'TÔ CARREGADÃO!', PAL.yellow, 38); SFX.zap(); } }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 360, 'TOMADA NELES!', PAL.red, 38);
    if (n === 2) FX.textPop(this.x, this.y - 360, 'MODO ECONOMIA...', PAL.cream, 38);
  }
  transUpdate() {
    this.zap = this.trans % 6 < 3 ? 1 : 0; if (this.trans % 12 === 0) SFX.zap();
    if (this.phase === 2) this.dark = Math.min(1, this.dark + 0.01);
    this.x = lerp(this.x, this.home, 0.05); this.air = lerp(this.air, 0, 0.1);
  }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.mouth = lerp(this.mouth, 0.2, 0.1); this.zap = Math.max(0, this.zap - 0.1); this.sq = lerp(this.sq, 1, 0.15);
    if (this.phase === 2) this.dark = Math.min(1, this.dark + 0.01);
    if (s === 'idle') {
      this.x = lerp(this.x, this.home, 0.05);
      if (t > (this.phase === 2 ? 40 : 50)) {
        const opts = this.phase === 0 ? ['bolts', 'sparks', 'hop'] : this.phase === 1 ? ['bolts', 'cable', 'ring', 'sparks'] : ['bolts', 'sparks', 'zzz', 'ring', 'hop'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'bolts') {
      // raios: nuvem marca a coluna, depois cai o raio
      if (t === 1) {
        this.boltX = []; const n = this.phase ? 4 : 3;
        for (let i = 0; i < n; i++) this.boltX.push(clamp(p.x + (i - (n - 1) / 2) * 170 + rand(-30, 30), 50, W - 330));
        SFX.charge();
      }
      if (t === 55) {
        SFX.zap(); SFX.explode(false); FX.shake(8); FX.flash(0.3, '#fffbe0'); this.zap = 1; this.mouth = 1;
        for (const bx of this.boltX) this.shoot({ x: bx, y: 0, life: 22, offscreenKill: false,
          boxFn: (h) => ({ x: h.x - 26, y: 0, w: 52, h: FLOOR }),
          drawFn: (h) => { ctx.translate(h.x, 0); ctx.beginPath(); ctx.moveTo(0, 0); let y = 0, x = 0; while (y < FLOOR) { y += 50; x = rand(-26, 26); ctx.lineTo(x, y); } ctx.lineWidth = 22; ctx.strokeStyle = PAL.ink; ctx.lineJoin = 'miter'; ctx.stroke(); ctx.lineWidth = 12; ctx.strokeStyle = PAL.yellow; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = PAL.white; ctx.stroke(); } });
        for (const bx of this.boltX) FX.burst(bx, FLOOR - 10, 6, { type: 'spark', col: PAL.yellow, angle: -Math.PI / 2, spread: 1.2, g: 0.3 });
      }
      if (t > 85) this.go('idle');
    } else if (s === 'sparks') {
      // bolinhas elétricas quicando pelo chão
      if (t % 30 === 5 && t < 100) {
        SFX.zap(); this.mouth = 0.7;
        this.shoot({ x: this.x - 90, y: this.y - 150, vx: -rand(4, 6), vy: -6, grav: 0.4, r: 16, life: 400, parry: Math.random() < 0.25,
          upd: (h) => { if (h.y > FLOOR - 16 && h.vy > 0) { h.vy = -10.5; h.y = FLOOR - 16; } if (h.x < 16) h.vx = Math.abs(h.vx); },
          drawFn: (h) => { D.circle(h.x, h.y, h.r, h.parry ? PAL.pink : PAL.yellow, 3); for (let k = 0; k < 4; k++) { const a = h.t * 0.3 + k * 1.6; D.line(h.x + Math.cos(a) * 12, h.y + Math.sin(a) * 12, h.x + Math.cos(a) * 24, h.y + Math.sin(a) * 24, 3, PAL.yellow); } D.shine(h.x - 5, h.y - 5, 4); } });
      }
      if (t > 140) this.go('idle');
    } else if (s === 'hop') {
      // pula para o outro lado e esmaga
      if (t < 25) this.sq = 1 - t / 25 * 0.2;
      if (t === 25) { this.targetX = this.home > W / 2 ? 230 : W - 230; this.vy = -20; this.vx = (this.targetX - this.x) / 52; SFX.boing(); }
      if (t > 25) {
        this.vy += 0.78; this.air += this.vy; this.x += this.vx;
        if (this.air >= 0 && t > 30) {
          this.air = 0; this.home = this.targetX; this.sq = 1.3; SFX.thud(); FX.shake(12);
          BossKit.shockwave(this.arena, this.x - 90, -1, 8, { col: PAL.yellow }); BossKit.shockwave(this.arena, this.x + 90, 1, 8, { col: PAL.yellow });
          this.go('idle');
        }
      }
    } else if (s === 'cable') {
      // o fio com o plugue serpenteia pelo chão e dá o bote
      if (t === 1) {
        SFX.whistle(); this.mouth = 0.9;
        const dir = this.x > W / 2 ? -1 : 1;
        this.plug = this.shoot({ x: this.x + dir * 80, y: FLOOR - 20, vx: dir * 8.5, life: 300, r: 22, keep: true, dir, sx: this.x, phase: 0, offscreenKill: false,
          boxFn: (h) => ({ x: h.x - 24, y: h.y - 20, w: 48, h: 40 }),
          upd: (h) => {
            if (h.phase === 0 && (h.x < 40 || h.x > W - 40)) { h.phase = 1; h.vx = 0; h.vy = -12; SFX.zap(); }
            if (h.phase === 1) { h.vy += 0.5; if (h.y > FLOOR - 20) { h.y = FLOOR - 20; h.vy = 0; h.phase = 2; h.vx = -h.dir * 10; } }
            if (h.phase === 2 && Math.abs(h.x - this.x) < 90) h.kill(this.arena, true);
          },
          drawFn: (h) => {
            ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(this.x + h.dir * 60, FLOOR - 40);
            const n = 14; for (let i = 1; i <= n; i++) { const k = i / n; ctx.lineTo(lerp(this.x + h.dir * 60, h.x, k), lerp(FLOOR - 40, h.y, k) + Math.sin(k * 12 + h.t * 0.4) * 10 * (1 - k)); }
            ctx.lineWidth = 14; ctx.strokeStyle = PAL.ink; ctx.stroke(); ctx.lineWidth = 7; ctx.strokeStyle = '#3d3d3d'; ctx.stroke();
            ctx.translate(h.x, h.y); ctx.scale(h.dir, 1); D.rrect(-10, -18, 34, 36, 6, PAL.lightgrey, 4); D.rrect(24, -12, 12, 6, 2, PAL.yellow, 2); D.rrect(24, 6, 12, 6, 2, PAL.yellow, 2);
          } });
      }
      if (t > 40 && t % 8 === 0 && this.plug && !this.plug.dead) FX.add({ x: this.plug.x, y: this.plug.y, vx: rand(-2, 2), vy: -rand(1, 3), life: 14, size: 5, type: 'spark', col: PAL.yellow });
      if (t > 60 && (!this.plug || this.plug.dead)) this.go('idle');
      if (t > 260) { if (this.plug) this.plug.kill(this.arena, true); this.go('idle'); }
    } else if (s === 'ring') {
      // anel elétrico que se expande com uma brecha
      if (t === 10 || (this.phase === 2 && t === 60)) {
        SFX.zap(); FX.shake(4); this.zap = 1;
        const gapA = angTo(this.x, this.y - 150, p.x, p.y - 40) + rand(-0.5, 0.5);
        const cx = this.x, cy = this.y - 150;
        this.shoot({ x: cx, y: cy, life: 240, keep: false, rad: 40, gapA, offscreenKill: false,
          upd: (h) => { h.rad += 5; },
          hitFn: (h, pl) => { const c = pl.center; const d = dist(h.x, h.y, c.x, c.y); if (Math.abs(d - h.rad) > 26) return false; let da = angTo(h.x, h.y, c.x, c.y) - h.gapA; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU; return Math.abs(da) > 0.42; },
          drawFn: (h) => { ctx.beginPath(); ctx.arc(h.x, h.y, h.rad, h.gapA + 0.42, h.gapA - 0.42 + TAU); ctx.lineWidth = 20; ctx.strokeStyle = PAL.ink; ctx.stroke(); ctx.lineWidth = 11; ctx.strokeStyle = PAL.yellow; ctx.stroke(); ctx.setLineDash([6, 10]); ctx.lineWidth = 3; ctx.strokeStyle = PAL.white; ctx.stroke(); } });
      }
      if (t > 110) this.go('idle');
    } else if (s === 'zzz') {
      // sonolenta: solta Zs que flutuam em direção aos jogadores
      if (t % 16 === 4 && t < 100) {
        this.mouth = 0.5;
        this.shoot({ x: this.x - 40, y: this.y - 290, vx: -rand(2, 4), vy: -rand(1, 2), r: 16, life: 360, parry: Math.random() < 0.3, ph: rand(0, TAU),
          upd: (h) => { const q = this.nearest(h.x, h.y); const a = angTo(h.x, h.y, q.x, q.y - 40); h.vx = lerp(h.vx, Math.cos(a) * 3.4, 0.03); h.vy = lerp(h.vy, Math.sin(a) * 3.4, 0.03); },
          drawFn: (h) => D.text('Z', h.x, h.y + Math.sin(h.t * 0.1 + h.ph) * 5, 40, h.parry ? PAL.pink : PAL.cream, { outline: 6, rot: Math.sin(h.t * 0.05) * 0.3 }) });
      }
      if (t > 130) this.go('idle');
    }
  }
  draw() {
    const t = this.t, lvl = clamp(this.hp / this.maxHp, 0, 1);
    ctx.save();
    D.shadow(this.x, FLOOR + 4, 100 - Math.min(50, -this.air * 0.2), 0.3);
    ctx.translate(this.x, this.y + this.air);
    ctx.scale(2 - this.sq, this.sq);
    // pernas
    const w = this.state === 'hop' ? 0 : Math.sin(t * 0.1) * 3;
    D.noodle(-40, -40, -50, 0, 6, 12); D.shoe(-55, 2, 2, -1, PAL.navy);
    D.noodle(40, -40, 50 + w, 0, -6, 12); D.shoe(55 + w, 2, 2, 1, PAL.navy);
    // corpo
    D.rrect(-85, -300, 170, 270, 40, '#3c3c44', 6);
    D.rrect(-30, -326, 60, 32, 10, '#b8b8c0', 5); // polo positivo
    D.text('+', 0, -308, 26, PAL.ink, { outline: 0 });
    // visor de carga
    D.rrect(-60, -270, 120, 210, 18, '#1c1c22', 4);
    const col = lvl > 0.66 ? '#64c864' : lvl > 0.33 ? PAL.yellow : PAL.red;
    const bars = Math.max(1, Math.ceil(lvl * 5));
    for (let i = 0; i < 5; i++) { const on = i < bars && (lvl > 0.2 || Math.floor(t / 15) % 2); D.rrect(-50, -100 - i * 34, 100, 26, 6, on ? col : '#2c2c34', 3); }
    // rosto sobre o visor
    const look = this.target().x < this.x ? -0.7 : 0.7;
    const sleepy = this.phase === 2 ? 0.45 : 0;
    D.pieEye(-28, -220, 22, 26, look, 0.2, Math.max(sleepy, (t % 150 > 144) ? 1 : 0), -1);
    D.pieEye(28, -220, 22, 26, look, 0.2, Math.max(sleepy, (t % 150 > 144) ? 1 : 0), 1);
    D.mouth(0, -168, 70, this.mouth, this.phase === 2 ? -0.2 : 0.6, true);
    // braços
    const zz = this.zap > 0.5 ? rand(-4, 4) : 0;
    D.noodle(-82, -200, -140 + zz, -240, 18, 12); D.glove(-140 + zz, -244, 1.9, -Math.PI / 2 - 0.4, false);
    D.noodle(82, -200, 140, -160 + Math.sin(t * 0.06) * 10, -16, 12); D.glove(140, -160 + Math.sin(t * 0.06) * 10, 1.9, 0.3, true);
    // faíscas ao redor
    if (this.zap > 0.3) for (let k = 0; k < 5; k++) { const a = rand(0, TAU); D.line(Math.cos(a) * 90, -160 + Math.sin(a) * 160, Math.cos(a) * 120, -160 + Math.sin(a) * 200, 4, PAL.yellow); }
    ctx.restore();
  }
  drawFront() {
    if (this.state === 'bolts' && this.st < 55 && this.boltX) for (const bx of this.boltX) {
      D.puff(bx, 50 + Math.sin(this.st * 0.3) * 3, 46, '#5a5a66', 3);
      ctx.save(); ctx.globalAlpha = 0.15 + Math.abs(Math.sin(this.st * 0.4)) * 0.2; ctx.fillStyle = PAL.yellow; ctx.fillRect(bx - 26, 80, 52, FLOOR - 80); ctx.restore();
    }
    // escuridão do modo economia: só enxerga perto dos heróis e de coisas brilhantes
    if (this.dark > 0.01 && !this.dead) {
      const c = this.darkC.getContext('2d');
      c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, W, H);
      c.fillStyle = `rgba(8,6,14,${0.82 * this.dark})`; c.fillRect(0, 0, W, H);
      c.globalCompositeOperation = 'destination-out';
      const hole = (x, y, r) => { const g = c.createRadialGradient(x, y, r * 0.3, x, y, r); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); };
      for (const pl of this.arena.players) if (!pl.dead) hole(pl.x, pl.y - 40, 230);
      hole(this.x, this.y - 200 + this.air, 170);
      for (const h of this.arena.hazards) hole(h.x, h.y, 70);
      ctx.drawImage(this.darkC, 0, 0);
    }
  }
}

BOSSES.push({
  id: 'bateria', order: 7, name: 'BATERIA VICIADA', short: 'Bateria', area: 'Notebook', title: '"Meus 3% vão durar pra sempre!"', par: 140,
  song: { name: 'b7', bpm: 200, key: 10, swing: 0.6, seed: 707, lead: 'brass', mood: 'minor', prog: [[0, 'm'], [0, 'm'], [8, '7'], [7, '7'], [0, 'm'], [3, 'maj7'], [8, '7'], [7, '7']] },
  create: (a) => new BateriaBoss(a),
  platforms: () => [{ x: 200, y: 460, w: 160, col: '#6a6a76' }, { x: 520, y: 380, w: 150, col: '#6a6a76' }],
  makeBg() {
    return BossKit.cache(() => {
      // interior do notebook: placa, baterias de fundo, fios
      ctx.fillStyle = '#34404a'; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.globalAlpha = 0.35;
      for (let i = 0; i < 6; i++) { D.rrect(60 + i * 200, 90, 140, 300, 30, '#22282e', 5); D.rrect(85 + i * 200, 120, 90, 240, 14, '#1a1f24', 3); }
      ctx.restore();
      ctx.strokeStyle = '#c8a040'; ctx.lineWidth = 6; ctx.globalAlpha = 0.4;
      for (let i = 0; i < 5; i++) { ctx.beginPath(); ctx.moveTo(0, 430 + i * 30); ctx.bezierCurveTo(300, 380 + i * 40, 700, 480 - i * 20, W, 420 + i * 30); ctx.stroke(); }
      ctx.globalAlpha = 1;
      D.text('⚡ 3% ⚡', W / 2, 70, 50, PAL.red, { outline: 8 });
      ctx.fillStyle = '#2a2e33'; ctx.fillRect(0, FLOOR, W, H - FLOOR); D.line(0, FLOOR, W, FLOOR, 7);
      for (let x = 0; x < W; x += 40) { ctx.fillStyle = x % 80 ? PAL.yellow : PAL.ink; ctx.beginPath(); ctx.moveTo(x, FLOOR + 6); ctx.lineTo(x + 40, FLOOR + 6); ctx.lineTo(x + 20, FLOOR + 26); ctx.fill(); }
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y + 10); ctx.scale(s * 0.3, s * 0.3);
    D.rrect(-85, -150, 170, 270, 40, '#3c3c44', 10); D.rrect(-30, -176, 60, 32, 10, '#b8b8c0', 8);
    for (let i = 0; i < 3; i++) D.rrect(-50, 60 - i * 34, 100, 26, 6, '#64c864', 5);
    D.pieEye(-28, -80, 22, 26, 0, 0, 0, -1); D.pieEye(28, -80, 22, 26, 0, 0, 0, 1);
    ctx.restore();
  },
});

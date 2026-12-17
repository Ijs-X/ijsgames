'use strict';
// ============================================================================
// CHEFÃO 3 — IMPRESSORA ENGASGADA (Escritório)
// ============================================================================
class ImpressoraBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 1950, x: W - 230, y: FLOOR, phaseAt: [0.66, 0.33], transLen: 120 });
    this.mouth = 0.1; this.shake = 0; this.legs = 0; this.vx = 0; this.dir = -1; this.hop = 0; this.paperOut = 0;
  }
  boxes() { const lift = this.legs * 80; return [{ box: { x: this.x - 150, y: this.y - 250 - lift, w: 300, h: 210 } }]; }
  harmBoxes() { const lift = this.legs * 80; return [{ x: this.x - 140, y: this.y - 240 - lift + this.hop, w: 280, h: 200 + lift * 0.6 }]; }
  intro() { this.shake = Math.sin(this.introT * 0.9) * 2; if (this.introT === 18) { FX.textPop(this.x, this.y - 300, 'ERRO: PAPEL ATOLADO', PAL.red, 30); SFX.zap(); } }
  onPhase(n) {
    if (n === 1) FX.textPop(this.x, this.y - 300, 'SEM TINTA?! HA!', PAL.red, 36);
    if (n === 2) FX.textPop(this.x, this.y - 330, 'IMPRIMINDO... VOCÊ!', PAL.red, 36);
  }
  transUpdate() {
    this.shake = Math.sin(this.trans * 1.1) * 5; this.mouth = 0.9;
    if (this.phase === 2) this.legs = Math.min(1, this.legs + 0.012);
    if (this.trans % 6 === 0) FX.add({ x: this.x + rand(-100, 100), y: this.y - 260, vx: rand(-3, 3), vy: rand(-6, -2), g: 0.25, life: 60, size: 18, type: 'paper', vr: rand(-0.3, 0.3) });
  }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.mouth = lerp(this.mouth, 0.1, 0.1); this.shake *= 0.85; this.paperOut = lerp(this.paperOut, 0, 0.08);
    if (this.phase === 2) { this.walk(p); this.legs = Math.min(1, this.legs + 0.012); }
    if (s === 'idle') {
      if (t > (this.phase === 2 ? 35 : 55)) {
        const opts = this.phase === 0 ? ['sheets', 'staples', 'jam'] : this.phase === 1 ? ['sheets', 'toner', 'jam', 'staples'] : ['cmyk', 'sheets', 'stomp', 'cmyk'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'sheets') {
      // folhas que planam em ondas
      const n = this.phase ? 6 : 4;
      if (t % 20 === 6 && t < n * 20) {
        this.paperOut = 1; this.mouth = 0.6; SFX.paper();
        const y0 = this.y - 140 - this.legs * 80, amp = rand(30, 70), ph = rand(0, TAU), yb = p.y - rand(30, 90);
        this.shoot({ x: this.x - 150, y: y0, vx: -5.2 - this.phase * 0.5, r: 16, life: 400, parry: Math.random() < 0.18,
          upd: (h) => { h.base = h.base == null ? h.y : h.base; h.base = lerp(h.base, yb, 0.02); h.y = h.base + Math.sin(h.t * 0.08 + ph) * amp; },
          boxFn: (h) => ({ x: h.x - 20, y: h.y - 14, w: 40, h: 28 }),
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(Math.sin(h.t * 0.08 + ph) * 0.4); ctx.transform(1, 0, -0.3, 1, 0, 0); D.rrect(-22, -15, 44, 30, 3, h.parry ? PAL.pink : PAL.white, 3); for (let i = 0; i < 3; i++) D.line(-14, -6 + i * 6, 14, -6 + i * 6, 2, PAL.lightgrey); } });
      }
      if (t > n * 20 + 30) this.go('idle');
    } else if (s === 'staples') {
      // grampos em arco que quicam
      if (t % 22 === 8 && t < 90) {
        this.mouth = 0.5; SFX.click();
        const x0 = this.x - 120, y0 = this.y - 250 - this.legs * 80;
        const T = 55, tx = p.x + rand(-80, 80), vy = -12, g = (2 * (FLOOR - 12 - y0 - vy * T)) / (T * T);
        this.shoot({ x: x0, y: y0, vx: (tx - x0) / T, vy, grav: g, r: 12, life: 400, spin: 0.3, parry: Math.random() < 0.2, bounces: 2,
          upd: (h) => { if (h.y > FLOOR - 12 && h.vy > 0) { if (h.bounces-- > 0) { h.vy = -h.vy * 0.6; h.vx *= 1.1; h.y = FLOOR - 12; SFX.tick(); } else h.kill(this.arena, false); } },
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); ctx.beginPath(); ctx.moveTo(-12, 6); ctx.lineTo(-12, -6); ctx.lineTo(12, -6); ctx.lineTo(12, 6); ctx.lineWidth = 9; ctx.strokeStyle = PAL.ink; ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = h.parry ? PAL.pink : PAL.lightgrey; ctx.stroke(); } });
      }
      if (t > 130) this.go('idle');
    } else if (s === 'jam') {
      // engasga, treme e cospe uma bobina de papel rolando pelo chão
      if (t < 45) { this.shake = Math.sin(t * 1.3) * 4; if (t % 8 === 0) SFX.zap(); }
      if (t === 45 || (this.phase && t === 95)) {
        this.mouth = 1; SFX.explode(false); FX.shake(6);
        this.shoot({ x: this.x - 120, y: FLOOR - 30, vx: -7.5, r: 30, life: 400, spin: -0.15,
          boxFn: (h) => ({ x: h.x - 28, y: h.y - 30, w: 56, h: 60 }),
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); D.circle(0, 0, 30, PAL.white, 4); D.circle(0, 0, 11, PAL.tan, 3); ctx.rotate(-h.rot); ctx.beginPath(); ctx.moveTo(10, 28); ctx.lineTo(120, 28); ctx.lineTo(120, 30); ctx.strokeStyle = PAL.ink; ctx.lineWidth = 3; ctx.stroke(); } });
      }
      if (t > (this.phase ? 150 : 100)) this.go('idle');
    } else if (s === 'toner') {
      // cartuchos de toner sobem e caem espirrando tinta (poça perigosa)
      if (t % 32 === 10 && t < 110) {
        this.mouth = 0.8; SFX.boing();
        const tx = clamp(p.x + rand(-120, 120), 60, W - 360);
        this.shoot({ x: this.x - 60, y: this.y - 270, vx: (tx - (this.x - 60)) / 70, vy: -16, grav: 0.42, r: 18, life: 300, spin: 0.15,
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.rot); D.rrect(-14, -24, 28, 48, 6, PAL.ink, 3); D.rrect(-10, -18, 20, 16, 3, PAL.cream, 0); D.text('T', 0, -9, 14, PAL.ink, { outline: 0 }); },
          upd: (h) => {
            if (h.y > FLOOR - 18) {
              h.kill(this.arena, true); SFX.thud(); FX.burst(h.x, FLOOR - 10, 10, { type: 'spark', col: PAL.ink, angle: -Math.PI / 2, spread: 1.2, g: 0.3 });
              this.shoot({ x: h.x, y: FLOOR - 6, life: 200, r: 10, offscreenKill: false,
                boxFn: (q) => ({ x: q.x - 46, y: FLOOR - 14, w: 92, h: 14 }),
                drawFn: (q) => { const k = Math.min(1, q.t / 10) * Math.min(1, q.life / 30); D.ellipse(q.x, FLOOR - 2, 52 * k, 10 * k, PAL.ink, 0); ctx.globalAlpha = 0.4; D.ellipse(q.x - 14, FLOOR - 5, 14 * k, 3, PAL.white, 0); } });
            }
          } });
      }
      if (t > 150) this.go('idle');
    } else if (s === 'cmyk') {
      // rajadas das 4 cores: ciano, magenta(parry!), amarelo, preto
      const cols = ['#3fb4c9', PAL.pink, PAL.yellow, PAL.ink];
      if (t % 12 === 4 && t < 96) {
        const k = Math.floor(t / 12) % 4;
        const sx = this.x - 100 * this.dir * -1, sy = this.y - 200 - this.legs * 80;
        const a = angTo(sx, sy, p.x, p.y - 40) + rand(-0.15, 0.15);
        SFX.pop(); this.mouth = 0.7;
        this.shoot({ x: sx, y: sy, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, r: 15, life: 300, parry: k === 1, drawFn: (h) => { D.circle(h.x, h.y, h.r, cols[k], 3); D.shine(h.x - 5, h.y - 5, 4); } });
      }
      if (t > 120) this.go('idle');
    } else if (s === 'stomp') {
      if (t === 1) { this.vyHop = -15; SFX.boing(); }
      this.hop += this.vyHop; this.vyHop += 0.8;
      if (this.hop >= 0 && t > 3) { this.hop = 0; this.vyHop = 0; SFX.thud(); FX.shake(10); BossKit.shockwave(this.arena, this.x - 150, -1, 8); BossKit.shockwave(this.arena, this.x + 150, 1, 8); this.go('idle'); }
    }
  }
  walk(p) {
    // fase 3: anda de um lado ao outro em pernas finas
    if (this.state === 'stomp') return;
    this.x += this.dir * 1.6;
    if (this.x < 260) this.dir = 1; if (this.x > W - 200) this.dir = -1;
  }
  draw() {
    const t = this.t, lift = this.legs * 80;
    ctx.save();
    D.shadow(this.x, FLOOR + 4, 170, 0.3);
    ctx.translate(this.x + this.shake, this.y + this.hop);
    // pernas (fase 3)
    if (this.legs > 0) {
      const w = Math.sin(t * 0.25) * 18;
      D.noodle(-80, -60 - lift, -90 + w, 0, 10, 14); D.shoe(-95 + w, 2, 2.4, -1, PAL.red);
      D.noodle(80, -60 - lift, 90 - w, 0, -10, 14); D.shoe(95 - w, 2, 2.4, 1, PAL.red);
    } else { D.rrect(-130, -28, 40, 28, 6, PAL.ink, 0); D.rrect(90, -28, 40, 28, 6, PAL.ink, 0); }
    ctx.translate(0, -lift);
    // bandeja de saída (boca) — embaixo
    D.rrect(-180, -90, 120, 24, 6, '#bfb8a6', 4);
    // corpo
    D.rrect(-150, -250, 300, 200, 26, '#e1dacb', 6);
    D.rrect(-150, -250, 300, 60, 26, '#cfc6b3', 6);
    // painel com botões
    D.rrect(40, -120, 90, 50, 8, '#bfb8a6', 4);
    D.circle(62, -95, 9, Math.floor(t / 20) % 2 ? PAL.red : PAL.orange, 3);
    D.circle(92, -95, 9, PAL.green, 3);
    D.text('ERRO', 85, -136, 18, PAL.red, { outline: 3 });
    // bandeja de entrada com papel
    ctx.save(); ctx.translate(-20, -250); ctx.rotate(-0.2);
    D.rrect(-80, -60, 170, 70, 6, PAL.white, 4); for (let i = 0; i < 4; i++) D.line(-60, -45 + i * 12, 60, -45 + i * 12, 3, PAL.lightgrey);
    ctx.restore();
    // rosto
    const look = this.target().x < this.x ? -0.8 : 0.8;
    D.pieEye(-80, -200, 26, 28, look, 0.3, (t % 160 > 154) ? 1 : 0, -1);
    D.pieEye(-10, -200, 26, 28, look, 0.3, (t % 160 > 154) ? 1 : 0, 1);
    // boca = fenda da impressora
    D.rrect(-140, -140, 160, 30 + this.mouth * 40, 10, '#3a1210', 5);
    ctx.save(); ctx.beginPath(); ctx.rect(-140, -140, 160, 30 + this.mouth * 40); ctx.clip();
    ctx.fillStyle = PAL.white; for (let i = 0; i < 6; i++) ctx.fillRect(-136 + i * 26, -140, 20, 10);
    ctx.restore();
    if (this.paperOut > 0.05) { ctx.save(); ctx.translate(-150 - this.paperOut * 30, -110); ctx.rotate(-0.1); D.rrect(-40, -20, 60, 40, 3, PAL.white, 3); ctx.restore(); }
    // braços
    const arm = Math.sin(t * 0.08) * 10;
    D.noodle(-145, -180, -210, -230 + arm, 18, 12); D.glove(-210, -235 + arm, 2, -Math.PI / 2, false);
    D.noodle(145, -180, 200, -150 - arm, -16, 12); D.glove(200, -150 - arm, 2, 0.3, true);
    ctx.restore();
  }
}

BOSSES.push({
  id: 'impressora', order: 3, name: 'IMPRESSORA ENGASGADA', short: 'Impressora', area: 'Escritório', title: '"Erro 404: Paciência não encontrada!"', par: 130,
  song: { name: 'b3', bpm: 160, key: 5, swing: 0.66, seed: 303, lead: 'brass', mood: 'march', prog: [[0, '6'], [0, '6'], [7, '7'], [7, '7'], [7, '7'], [7, '7'], [0, '6'], [0, '6'], [5, '6'], [5, 'm6'], [0, '6'], [9, '7'], [2, '7'], [7, '7'], [0, '6'], [0, '6']] },
  create: (a) => new ImpressoraBoss(a),
  platforms: () => [{ x: 240, y: 470, w: 170, col: '#a87b4f' }],
  makeBg() {
    return BossKit.cache(() => {
      // parede de escritório com papel listrado
      ctx.fillStyle = '#d9c9a1'; ctx.fillRect(0, 0, W, H);
      for (let x = 0; x < W; x += 60) { ctx.fillStyle = 'rgba(150,110,60,0.12)'; ctx.fillRect(x, 0, 28, FLOOR); }
      // janela com persiana
      D.rrect(120, 70, 300, 240, 8, '#a9c7c4', 6);
      for (let i = 0; i < 9; i++) D.line(126, 90 + i * 24, 414, 90 + i * 24, 5, '#e9e1cf');
      // quadros e calendário
      D.rrect(520, 90, 160, 120, 6, PAL.cream, 5); D.text('JAN', 600, 116, 24, PAL.red, { outline: 0 }); for (let i = 0; i < 12; i++) D.rrect(532 + (i % 4) * 36, 135 + Math.floor(i / 4) * 24, 30, 18, 3, PAL.white, 2);
      D.rrect(740, 80, 140, 180, 6, '#b48a5a', 5); D.rrect(752, 92, 116, 156, 4, '#e9e1cf', 3); D.text('CHEFE', 810, 170, 22, PAL.ink, { outline: 0 });
      // mesa (chão)
      ctx.fillStyle = '#9b6b3f'; ctx.fillRect(0, FLOOR, W, H - FLOOR);
      D.line(0, FLOOR, W, FLOOR, 7);
      ctx.save(); ctx.globalAlpha = 0.25; for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.moveTo(0, FLOOR + 14 + i * 12); ctx.bezierCurveTo(400, FLOOR + 6 + i * 12, 800, FLOOR + 22 + i * 12, W, FLOOR + 12 + i * 12); ctx.strokeStyle = '#5a3a1f'; ctx.lineWidth = 3; ctx.stroke(); } ctx.restore();
      // caneca e pilhas de papel no fundo
      D.rrect(40, FLOOR - 70, 50, 70, 8, PAL.red, 5); ctx.beginPath(); ctx.arc(94, FLOOR - 36, 16, -1.2, 1.2); ctx.lineWidth = 6; ctx.strokeStyle = PAL.ink; ctx.stroke();
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y + 20); ctx.scale(s * 0.3, s * 0.3);
    D.rrect(-150, -200, 300, 200, 26, '#e1dacb', 10); D.pieEye(-70, -130, 26, 28, 0, 0, 0, -1); D.pieEye(0, -130, 26, 28, 0, 0, 0, 1);
    D.rrect(-130, -80, 150, 40, 10, '#3a1210', 8); D.rrect(-80, -260, 160, 70, 6, PAL.white, 8);
    ctx.restore();
  },
});

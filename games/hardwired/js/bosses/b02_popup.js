'use strict';
// ============================================================================
// CHEFÃO 2 — POP-UP PIRATA (Navegador)
// ============================================================================
class PopupBoss extends Boss {
  constructor(arena) {
    super(arena, { baseHp: 1850, x: 980, y: 260, phaseAt: [0.66, 0.33], transLen: 100 });
    this.ww = 300; this.wh = 220; this.tx = 980; this.ty = 260; this.mouth = 0.1; this.cannon = 0; this.spin = 0; this.xBtn = true;
  }
  boxes() { return [{ box: { x: this.x - this.ww / 2, y: this.y - this.wh / 2, w: this.ww, h: this.wh } }]; }
  harmBoxes() { return [{ x: this.x - this.ww / 2 + 20, y: this.y - this.wh / 2 + 20, w: this.ww - 40, h: this.wh - 40 }]; }
  intro() { this.y = 260 + Math.sin(this.introT * 0.08) * 10; if (this.introT === 15) FX.textPop(this.x, this.y - 170, 'VOCÊ GANHOU UM PRÊMIO!', PAL.yellow, 30); }
  onPhase(n) {
    if (n === 1) { FX.textPop(this.x, this.y - 170, 'ARRR! AGORA É PIRATARIA!', PAL.red, 34); this.ty = 300; }
    if (n === 2) FX.textPop(W / 2, 140, 'TELA CHEIA DE ANÚNCIOS!', PAL.red, 40);
  }
  transUpdate() {
    this.mouth = 0.9;
    if (this.phase === 2) { this.tx = 840; this.ty = 250; this.ww = lerp(this.ww, 360, 0.05); this.wh = lerp(this.wh, 250, 0.05); }
    this.x = lerp(this.x, this.tx, 0.06); this.y = lerp(this.y, this.ty, 0.06);
    if (this.trans % 10 === 0) FX.burst(this.x + rand(-150, 150), this.y + rand(-100, 100), 4, { type: 'star', col: PAL.yellow });
  }
  move() {
    this.x = lerp(this.x, this.tx, 0.03); this.y = lerp(this.y, this.ty + Math.sin(this.t * 0.05) * 14, 0.05);
  }
  think() {
    const p = this.target(), s = this.state, t = this.st;
    this.mouth = lerp(this.mouth, 0.12, 0.1);
    if (this.phase === 2) { this.tx = 840; this.ty = 250; this.ww = lerp(this.ww, 360, 0.05); this.wh = lerp(this.wh, 250, 0.05); }
    this.move();
    if (s === 'idle') {
      if (this.phase < 2 && t === 1) { this.tx = rand(820, 1080); this.ty = this.phase ? rand(270, 330) : rand(200, 300); }
      if (t > (this.phase === 2 ? 30 : 50)) {
        const opts = this.phase === 0 ? ['ads', 'banner', 'cursors'] : this.phase === 1 ? ['ads', 'cannon', 'banner', 'xchase', 'cursors'] : ['spiral', 'ads', 'loading'];
        let pk = choose(opts); if (pk === this.last) pk = choose(opts); this.last = pk; this.go(pk);
      }
    } else if (s === 'ads') {
      const n = this.phase ? 5 : 3;
      if (t % 30 === 5 && t < n * 30) this.spawnAd(p);
      if (t > n * 30 + 20) this.go('idle');
    } else if (s === 'banner') {
      // faixa gigante atravessando em altura baixa ou alta
      if (t === 1) { this.bannerHigh = Math.random() < 0.5; SFX.whistle(); this.mouth = 1; }
      if (t === 40) {
        const high = this.bannerHigh;
        const y = high ? FLOOR - 104 : FLOOR - 34;
        this.shoot({ x: W + 220, y, vx: -9 - this.phase, life: 400, parry: false, harm: true,
          boxFn: (h) => ({ x: h.x - 210, y: h.y - 22, w: 420, h: 44 }),
          drawFn: (h) => {
            ctx.translate(h.x, h.y);
            ctx.beginPath(); ctx.moveTo(-210, -22); for (let i = 0; i <= 10; i++) ctx.lineTo(-210 + i * 42, -22 + Math.sin(h.t * 0.3 + i) * 3);
            ctx.lineTo(210, 22); for (let i = 10; i >= 0; i--) ctx.lineTo(-210 + i * 42, 22 + Math.sin(h.t * 0.3 + i) * 3); ctx.closePath();
            D.fs(Math.floor(h.t / 6) % 2 ? PAL.yellow : PAL.red, 4);
            D.text('CLIQUE AQUI!!!', 0, 2, 30, PAL.cream, { outline: 6 });
          } });
      }
      if (t < 40) this.warnY = this.bannerHigh ? FLOOR - 104 : FLOOR - 34;
      else this.warnY = null;
      if (t > 110) this.go('idle');
    } else if (s === 'cursors') {
      if (t === 10 || t === 50 || (this.phase && t === 90)) {
        this.mouth = 0.8; SFX.laser();
        const a0 = angTo(this.x - 120, this.y, p.x, p.y - 40);
        for (let k = -2; k <= 2; k++) {
          const a = a0 + k * 0.2;
          this.shoot({ x: this.x - 120, y: this.y + 20, vx: Math.cos(a) * 7, vy: Math.sin(a) * 7, r: 13, parry: k === 0 && t === 50, life: 300,
            drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(Math.atan2(h.vy, h.vx) + Math.PI * 0.75); ctx.scale(1.6, 1.6); D.poly([0, 0, 0, 18, 4.5, 14, 8, 21, 11, 19.5, 7.5, 13, 13, 13], h.parry ? PAL.pink : PAL.white, 2.5); } });
        }
      }
      if (t > 130) this.go('idle');
    } else if (s === 'cannon') {
      // balas de canhão em formato de @
      if (t % 26 === 8 && t < 120) {
        this.cannon = 1; SFX.explode(false); FX.shake(4);
        const tx = p.x + rand(-60, 60), T = 60, x0 = this.x - this.ww / 2, y0 = this.y + 40;
        const vy = -10, g = (2 * (FLOOR - 20 - y0 - vy * T)) / (T * T);
        this.shoot({ x: x0, y: y0, vx: (tx - x0) / T, vy, grav: g, r: 20, life: 300, parry: Math.random() < 0.25, spin: -0.2,
          drawFn: (h) => { D.circle(h.x, h.y, h.r, h.parry ? PAL.pink : PAL.ink, 3); D.text('@', h.x, h.y + 2, 30, PAL.cream, { outline: 0, rot: h.rot }); },
          upd: (h) => { if (h.y > FLOOR - h.r) { h.kill(this.arena, true); FX.boom(h.x, FLOOR - 10, 0.5); SFX.explode(false); BossKit.shockwave(this.arena, h.x, -1, 6, { w: 26, h: 28 }); BossKit.shockwave(this.arena, h.x, 1, 6, { w: 26, h: 28 }); } } });
        FX.burst(x0, y0, 6, { type: 'puff', col: PAL.lightgrey, angle: Math.PI, spread: 0.6 });
      }
      this.cannon = lerp(this.cannon, 0, 0.1);
      if (t > 160) this.go('idle');
    } else if (s === 'xchase') {
      // o botão X se solta e persegue quicando
      if (t === 1 && this.xBtn) {
        this.xBtn = false; SFX.boing(); FX.textPop(this.x + this.ww / 2, this.y - this.wh / 2 - 40, 'NÃO FECHE!', PAL.red, 26);
        this.shoot({ x: this.x + this.ww / 2 - 24, y: this.y - this.wh / 2 + 18, vx: -4, vy: -6, grav: 0.4, r: 24, life: 600, shootable: true, target: true, hp: 40,
          boxFn: (h) => ({ x: h.x - 24, y: h.y - 24, w: 48, h: 48 }),
          upd: (h) => { const q = this.nearest(h.x, h.y); if (h.y > FLOOR - 24) { h.y = FLOOR - 24; h.vy = -12 - Math.random() * 3; h.vx = clamp((q.x - h.x) / 40, -6, 6); SFX.boing(); } if (h.x < 30 || h.x > W - 30) h.vx *= -1; },
          drawFn: (h) => { ctx.translate(h.x, h.y); ctx.rotate(h.t * 0.1); D.rrect(-24, -24, 48, 48, 8, h.flash > 0 ? PAL.yellow : PAL.red, 4); D.line(-12, -12, 12, 12, 7, PAL.cream); D.line(12, -12, -12, 12, 7, PAL.cream); if (h.flash > 0) h.flash--; },
          onDeath: (h, a, quiet) => { this.xBtn = true; if (!quiet) { FX.boom(h.x, h.y, 0.7); SFX.explode(false); } } });
      }
      if (t > 60) this.go(this.phase ? choose(['ads', 'cursors']) : 'idle');
    } else if (s === 'spiral') {
      // espiral de biscoitos (cookies!)
      this.spin += 0.11;
      if (t % 5 === 0 && t < 170) {
        for (let k = 0; k < 3; k++) {
          const a = this.spin + k * TAU / 3;
          this.shoot({ x: this.x, y: this.y, vx: Math.cos(a) * 4.2, vy: Math.sin(a) * 4.2, r: 13, life: 300, parry: t % 60 === 0 && k === 0,
            drawFn: (h) => { D.circle(h.x, h.y, h.r, h.parry ? PAL.pink : PAL.tan, 3); for (let i = 0; i < 3; i++) D.circle(h.x + Math.cos(i * 2.1) * 5, h.y + Math.sin(i * 2.1) * 5, 2.2, PAL.brown, 0); } });
        }
        if (t % 15 === 0) SFX.pop();
      }
      if (t > 200) this.go('idle');
    } else if (s === 'loading') {
      // barras de "carregando" que descem do céu em colunas, com aviso
      if (t === 1) { this.cols = []; const n = 4; const gap = randi(0, n - 1); for (let i = 0; i < 6; i++) if (i !== gap && i !== gap + 1) this.cols.push(80 + i * 205 + rand(-20, 20)); SFX.charge(); }
      if (t === 60) for (const cx of this.cols) {
        this.shoot({ x: cx, y: -260, vy: 15, life: 120, offscreenKill: false,
          boxFn: (h) => ({ x: h.x - 34, y: h.y - 250, w: 68, h: 250 }),
          upd: (h) => { if (h.y > FLOOR) { h.y = FLOOR; h.vy = 0; if (!h.landed) { h.landed = true; SFX.thud(); FX.shake(6); FX.dust(h.x, FLOOR, 6); } } if (h.landed && h.t > 60) h.vy = -20; },
          drawFn: (h) => { ctx.translate(h.x, h.y); D.rrect(-34, -250, 68, 250, 10, PAL.cream, 4); const f = ((h.t * 3) % 230); D.rrect(-26, -242, 52, Math.min(234, f), 6, PAL.green, 0); D.text('...', 0, -30, 26, PAL.ink, { outline: 0 }); } });
      }
      if (t > 150) this.go('idle');
    }
  }
  spawnAd(p) {
    const x = rand(80, W - 380), y = rand(90, FLOOR - 220);
    SFX.pop(); this.mouth = 0.7;
    this.shoot({ x, y, life: 160, shootable: true, target: true, hp: 12, harm: false, keep: false,
      boxFn: (h) => ({ x: h.x - 60, y: h.y - 45, w: 120, h: 90 }),
      upd: (h, a) => {
        if (h.t === 60 || (this.phase && h.t === 100)) {
          const q = this.nearest(h.x, h.y); const ang = angTo(h.x, h.y, q.x, q.y - 40);
          SFX.zap();
          this.shoot({ x: h.x, y: h.y, vx: Math.cos(ang) * 6.5, vy: Math.sin(ang) * 6.5, r: 12, life: 300, parry: Math.random() < 0.2, drawFn: BULLETS.star(PAL.yellow) });
        }
      },
      drawFn: (h) => {
        const k = Math.min(1, h.t / 8);
        ctx.translate(h.x, h.y); ctx.scale(k, k);
        D.rrect(-60, -45, 120, 90, 6, h.flash > 0 ? PAL.yellow : PAL.cream, 4);
        D.rrect(-60, -45, 120, 20, 6, PAL.navy, 4);
        D.rrect(38, -42, 16, 14, 3, PAL.red, 2);
        const msgs = ['GRÁTIS!', 'OFERTA!', '$$$', 'CLIQUE!'];
        D.text(msgs[(Math.floor(h.x) % 4 + 4) % 4], 0, 0, 22, PAL.red, { outline: 4 });
        const c = 1 - h.t / 60;
        if (c > 0) { ctx.beginPath(); ctx.arc(0, 28, 10, -Math.PI / 2, -Math.PI / 2 + TAU * c); ctx.lineWidth = 5; ctx.strokeStyle = PAL.red; ctx.stroke(); }
        if (h.flash > 0) h.flash--;
      },
      onDeath: (h, a, quiet) => { FX.pop(h.x, h.y, PAL.cream); if (!quiet) SFX.pop(); } });
  }
  draw() {
    const t = this.t, x = this.x, y = this.y, w = this.ww, h = this.wh;
    ctx.save();
    D.shadow(x, FLOOR + 4, w * 0.35, 0.15);
    ctx.translate(x, y + Math.sin(t * 0.1) * 2);
    ctx.rotate(Math.sin(t * 0.04) * 0.03);
    // janela
    D.rrect(-w / 2 + 10, -h / 2 + 10, w, h, 12, PAL.ink, 0);
    D.rrect(-w / 2, -h / 2, w, h, 12, PAL.cream, 6);
    D.rrect(-w / 2, -h / 2, w, 40, 12, this.phase ? PAL.darkred : PAL.navy, 6);
    D.text(this.phase ? 'pirata.exe' : 'PRÊMIO.exe', -w / 2 + 80, -h / 2 + 22, 20, PAL.cream, { outline: 0, font: 'slab' });
    D.rrect(w / 2 - 94, -h / 2 + 8, 24, 24, 4, PAL.lightgrey, 3); D.rrect(w / 2 - 64, -h / 2 + 8, 24, 24, 4, PAL.lightgrey, 3);
    if (this.xBtn) { D.rrect(w / 2 - 34, -h / 2 + 8, 24, 24, 4, PAL.red, 3); D.line(w / 2 - 28, -h / 2 + 14, w / 2 - 16, -h / 2 + 26, 3, PAL.cream); D.line(w / 2 - 16, -h / 2 + 14, w / 2 - 28, -h / 2 + 26, 3, PAL.cream); }
    // rosto
    const look = this.target().x < x ? -0.8 : 0.8;
    D.pieEye(-50, -5, 30, 36, look, 0.2, (t % 170 > 163) ? 1 : 0, -1);
    if (this.phase > 0) { D.ellipse(50, -5, 30, 34, PAL.ink, 4); D.line(-w / 2 + 20, -h / 2 + 50, w / 2 - 10, 10, 5); }
    else D.pieEye(50, -5, 30, 36, look, 0.2, (t % 170 > 163) ? 1 : 0, 1);
    D.mouth(0, 62, 120, this.mouth + (this.state === 'spiral' ? 0.5 : 0), 0.7, true);
    // "botão" piscando
    if (this.phase === 0) { const on = Math.floor(t / 15) % 2; D.rrect(-70, h / 2 - 2, 140, 30, 10, on ? PAL.yellow : PAL.orange, 4); D.text('CLIQUE!', 0, h / 2 + 13, 20, PAL.ink, { outline: 0 }); }
    // chapéu de pirata
    if (this.phase > 0) {
      ctx.save(); ctx.translate(-10, -h / 2 - 6); ctx.rotate(-0.12);
      ctx.beginPath(); ctx.moveTo(-150, 6); ctx.quadraticCurveTo(-90, -110, 0, -100); ctx.quadraticCurveTo(90, -110, 150, 6); ctx.quadraticCurveTo(0, -20, -150, 6); ctx.closePath(); D.fs(PAL.ink, 5);
      D.circle(0, -55, 22, PAL.cream, 3); D.circle(-7, -60, 5, PAL.ink, 0); D.circle(7, -60, 5, PAL.ink, 0); D.line(-14, -40, 14, -32, 4, PAL.cream); D.line(14, -40, -14, -32, 4, PAL.cream);
      ctx.restore();
    }
    // canhão sai pela lateral
    if (this.cannon > 0.05) { ctx.save(); ctx.translate(-w / 2 - 10 + this.cannon * -20, 40); D.rrect(-50, -20, 60, 40, 10, PAL.grey, 4); D.ellipse(-50, 0, 8, 20, PAL.ink, 3); ctx.restore(); }
    // mãos (luvas) segurando a janela
    D.glove(-w / 2 - 14, 30 + Math.sin(t * 0.07) * 6, 1.8, Math.PI, true);
    D.glove(w / 2 + 14, 30 - Math.sin(t * 0.07) * 6, 1.8, 0, true);
    ctx.restore();
  }
  drawFront() {
    if (this.warnY != null && this.state === 'banner') {
      for (let i = 0; i < 3; i++) BossKit.arrowWarn(W - 60, this.warnY, this.st + i * 5, Math.PI / 2);
      ctx.save(); ctx.globalAlpha = 0.18 + Math.abs(Math.sin(this.st * 0.3)) * 0.15; ctx.fillStyle = PAL.red; ctx.fillRect(0, this.warnY - 22, W, 44); ctx.restore();
    }
    if (this.state === 'loading' && this.st < 60 && this.cols) for (const cx of this.cols) { BossKit.warnMark(cx, FLOOR + 4, 40, this.st); BossKit.arrowWarn(cx, 60, this.st); }
  }
}

BOSSES.push({
  id: 'popup', order: 2, name: 'POP-UP PIRATA', short: 'Pop-Up', area: 'Navegador', title: '"Parabéns! Você foi saqueado!"', par: 120,
  song: { name: 'b2', bpm: 178, key: 2, swing: 0.6, seed: 202, lead: 'clarinet', mood: 'minor', prog: [[0, 'm'], [0, 'm6'], [7, '7'], [7, '7'], [5, 'm'], [0, 'm'], [7, '7'], [0, 'm']] },
  create: (a) => new PopupBoss(a),
  platforms: () => [{ x: 130, y: 480, w: 190 }, { x: 420, y: 400, w: 180 }],
  makeBg() {
    return BossKit.cache(() => {
      ctx.fillStyle = '#d8cfb8'; ctx.fillRect(0, 0, W, H);
      // janela de navegador gigante
      D.rrect(20, 20, W - 40, FLOOR - 10, 16, '#efe6d2', 6);
      D.rrect(20, 20, W - 40, 70, 16, '#a9b9c9', 6);
      ['Início', 'Notícias', 'Jogos', 'GRÁTIS!!!'].forEach((s, i) => { D.rrect(40 + i * 200, 34, 186, 44, 10, i === 3 ? '#e7c46a' : '#d5dde6', 4); D.text(s, 133 + i * 200, 56, 20, PAL.ink, { outline: 0, font: 'slab' }); });
      D.rrect(40, 100, W - 80, 40, 20, PAL.white, 4); D.text('www.premio-gratis-de-verdade.com', 330, 120, 18, PAL.grey, { outline: 0, font: 'slab' });
      // conteúdo do site: colunas e anúncios desbotados
      ctx.save(); ctx.globalAlpha = 0.5;
      for (let i = 0; i < 5; i++) { D.rrect(60, 170 + i * 80, 420, 50, 6, '#e0d6c0', 3); }
      D.rrect(820, 170, 380, 300, 10, '#f2d8a2', 4); D.text('$$$', 1010, 320, 80, PAL.orange, { outline: 6 });
      ctx.restore();
      // chão: barra de rolagem/rodapé
      ctx.fillStyle = '#b8ab8f'; ctx.fillRect(0, FLOOR, W, H - FLOOR); D.line(0, FLOOR, W, FLOOR, 7);
      for (let x = 0; x < W; x += 64) D.rrect(x + 6, FLOOR + 18, 52, 28, 6, '#cbbfa5', 3);
    });
  },
  drawBack(a) { ctx.drawImage(a.bg, 0, 0); },
  icon(x, y, s, t) {
    ctx.save(); ctx.translate(x, y); ctx.scale(s * 0.36, s * 0.36);
    D.rrect(-120, -90, 240, 180, 12, PAL.cream, 9); D.rrect(-120, -90, 240, 36, 12, PAL.darkred, 9);
    D.pieEye(-40, 0, 26, 30, 0, 0, 0, -1); D.ellipse(40, 0, 26, 30, PAL.ink, 8); D.mouth(0, 50, 100, 0.5, 0.8, true);
    ctx.beginPath(); ctx.moveTo(-130, -86); ctx.quadraticCurveTo(0, -200, 130, -86); ctx.closePath(); D.fs(PAL.ink, 8);
    ctx.restore();
  },
});

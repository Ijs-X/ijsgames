'use strict';
// ============================================================================
// Arena de chefão: fluxo da luta, perigos, HUD, nocaute e notas
// ============================================================================
const DIFFS = {
  facil: { key: 'facil', name: 'FÁCIL', hp: 0.6, tempo: 0.78, spd: 0.8, php: 4, col: '#5d9a48', desc: ['Chefões com bem menos vida', 'Ataques mais lentos e espaçados', '4 pontos de vida'] },
  normal: { key: 'normal', name: 'NORMAL', hp: 1, tempo: 1, spd: 1, php: 3, col: '#3c6fa8', desc: ['O jeito certo de jogar', 'Dificuldade sobe aos poucos', '3 pontos de vida'] },
  expert: { key: 'expert', name: 'EXPERT', hp: 1.3, tempo: 1.16, spd: 1.15, php: 3, col: '#c9392c', desc: ['Chefões mais fortes e rápidos', 'Ataques sem descanso', 'Só para os bons de verdade!'] },
};
// parâmetros da luta: a dificuldade escolhida + curva que sobe do 1º ao 10º chefão
function diffParams(order) {
  const d = DIFFS[Save.data.difficulty] || DIFFS.normal;
  const r = clamp(((order || 1) - 1) / 9, 0, 1);
  return { key: d.key, name: d.name, hp: d.hp * (0.74 + 0.26 * r), tempo: d.tempo * (0.84 + 0.16 * r), spd: d.spd * (0.86 + 0.14 * r), php: d.php };
}

class Hazard {
  // o: {x,y,vx,vy,r,box(fn),life,grav,parry,shootable,hp,draw(h),update(h,arena),onDeath(h,arena),spin,target}
  constructor(o) {
    Object.assign(this, { vx: 0, vy: 0, r: 14, life: 600, grav: 0, parry: false, shootable: false, hp: 1, t: 0, dead: false, rot: 0, spin: 0, harm: true, offscreenKill: true }, o);
  }
  get box() { return this.boxFn ? this.boxFn(this) : null; }
  update(arena) {
    this.t++;
    if (this.upd) this.upd(this, arena);
    this.vy += this.grav;
    this.x += this.vx; this.y += this.vy; this.rot += this.spin;
    if (--this.life <= 0) this.kill(arena, true);
    if (this.offscreenKill && (this.x < -260 || this.x > W + 260 || this.y < -400 || this.y > H + 200)) this.dead = true;
  }
  hits(p) {
    if (!this.harm) return false;
    if (this.hitFn) return this.hitFn(this, p);
    const hb = p.hurtbox;
    if (this.boxFn) return rectHit(this.box, hb);
    return circleRect(this.x, this.y, this.r, hb);
  }
  hitsRect(r) {
    if (this.boxFn) return rectHit(this.box, r);
    return circleRect(this.x, this.y, this.r, r);
  }
  damage(d, by) {
    if (!this.shootable) return;
    this.hp -= d; this.flash = 4;
    if (this.hp <= 0) this.kill(Arena.current, false);
  }
  kill(arena, quiet) {
    if (this.dead) return;
    this.dead = true;
    if (this.onDeath) this.onDeath(this, arena, quiet);
    else if (!quiet) { FX.pop(this.x, this.y); SFX.pop(); }
  }
  draw() {
    if (this.drawFn) { ctx.save(); this.drawFn(this); ctx.restore(); }
    else D.circle(this.x, this.y, this.r, this.parry ? PAL.pink : PAL.red, 3);
  }
}

// bala comum com visual pronto
const BULLETS = {
  orb(col) { return (h) => { D.circle(h.x, h.y, h.r, h.parry ? PAL.pink : col || PAL.red, 3); D.shine(h.x - h.r * 0.35, h.y - h.r * 0.35, h.r * 0.3); }; },
  star(col) { return (h) => { D.star(h.x, h.y, h.r * 1.25, h.parry ? PAL.pink : col || PAL.yellow, h.t * 0.15); }; },
};

class Boss {
  constructor(arena, o) {
    this.arena = arena; this.t = 0; this.flash = 0; this.dead = false; this.phase = 0; this.trans = 0;
    this.x = W - 300; this.y = FLOOR; this.state = 'idle'; this.st = 0; this.atk = 0; this.introT = 0;
    Object.assign(this, o || {});
    this.maxHp = this.hp = Math.round((this.baseHp || 1800) * arena.diff.hp * (arena.players.length > 1 ? 1.5 : 1));
    this.tempoAcc = 0;
    this.phaseAt = this.phaseAt || [0.66, 0.33];
  }
  get frac() { return this.hp / this.maxHp; }
  players() { return this.arena.players.filter((p) => !p.dead); }
  target() { const ps = this.players(); if (!ps.length) return { x: W / 2, y: FLOOR - 40, center: { x: W / 2, y: FLOOR - 40 } }; return ps[this.t % 600 < 300 || ps.length === 1 ? 0 : 1] || ps[0]; }
  nearest(x, y) { let b = null, bd = 1e9; for (const p of this.players()) { const d = dist(x, y, p.x, p.y); if (d < bd) { bd = d; b = p; } } return b || this.target(); }
  boxes() { return []; }
  damage(d, by, part) {
    if (this.dead || this.trans > 0 || this.arena.state !== 'fight' || this.invuln) return;
    const mult = part && part.mult != null ? part.mult : 1;
    this.hp -= d * mult; this.flash = 3;
    if (part && part.onHit) part.onHit(d);
    if (this.hp <= 0) { this.hp = 0; this.dead = true; this.arena.knockout(); return; }
    const next = this.phaseAt[this.phase];
    if (next != null && this.frac <= next) {
      this.phase++; this.trans = this.transLen || 90; this.st = 0; this.state = 'trans';
      SFX.phase(); FX.shake(10); Music.setIntensity(this.phase);
      if (this.onPhase) this.onPhase(this.phase);
    }
  }
  update() {
    this.t++; if (this.flash > 0) this.flash--;
    if (this.trans > 0) { this.trans--; if (this.transUpdate) this.transUpdate(); if (this.trans === 0) { this.state = 'idle'; this.st = 0; } return; }
    if (this.arena.state === 'intro') { this.introT++; if (this.intro) this.intro(); return; }
    if (this.arena.state !== 'fight') { if (this.idleAnim) this.idleAnim(); return; }
    // ritmo do chefão conforme a dificuldade
    this.tempoAcc += this.arena.diff.tempo;
    while (this.tempoAcc >= 1) { this.tempoAcc--; this.st++; this.think(); }
  }
  // muda o estado de ataque
  go(s) { this.state = s; this.st = 0; }
  shoot(o) { return this.arena.addHazard(new Hazard(o)); }
  think() {}
  draw() {}
}

const Arena = {
  current: null,
  start(def, players, onExit) {
    const a = Object.create(ArenaProto);
    a.init(def, players, onExit);
    Arena.current = a;
    return a;
  },
};

const ArenaProto = {
  init(def, players, onExit) {
    this.def = def; this.players = players; this.onExit = onExit;
    this.shots = []; this.hazards = []; this.platforms = (def.platforms ? def.platforms() : []);
    this.minX = def.minX || 0; this.maxX = def.maxX || W;
    this.t = 0; this.state = 'intro'; this.stateT = 0; this.paused = false; this.pauseSel = 0;
    FX.clear();
    this.diff = diffParams(def.order);
    players.forEach((p, i) => { p.reset(def.spawnX ? def.spawnX + i * 90 : 200 + i * 90); p.frozen = true; p.hp = p.maxHp = this.diff.php + (p.charm === 'bateria' ? 1 : 0); });
    this.bg = def.makeBg ? def.makeBg() : null;
    this.boss = def.create(this);
    this.fightT = 0; this.knockT = 0; this.goSel = 0; this.result = null;
    Music.play(def.song); Music.setIntensity(0);
    this.banner = null;
  },
  floorY(x) { return this.def.floorY ? this.def.floorY(x, this) : FLOOR; },
  addShot(s) { this.shots.push(s); },
  addHazard(h) {
    const k = this.diff.spd;
    if (k !== 1 && !h.noScale) { h.vx *= k; h.vy *= k; h.grav *= k * k; }
    this.hazards.push(h); return h;
  },
  targets() {
    const out = [];
    if (this.boss && !this.boss.dead && this.state === 'fight') for (const b of this.boss.boxes()) out.push({ box: b.box || b, part: b.box ? b : null, ref: this.boss });
    for (const h of this.hazards) if (h.target && !h.dead && h.box) out.push({ box: h.box, part: h, ref: h });
    return out;
  },
  alivePlayers() { return this.players.filter((p) => !p.dead); },
  onPlayerDeath(p) {
    if (this.alivePlayers().length === 0) {
      this.state = 'gameover'; this.stateT = 0; Music.stop(1.2);
    }
  },
  knockout() {
    this.state = 'knockout'; this.stateT = 0;
    this.hazards.forEach((h) => { if (!h.keep) h.kill(this, false); });
    SFX.knockout(); FX.flash(0.9); FX.shake(16); Music.stop(0.6);
    this.result = this.computeResult();
  },
  computeResult() {
    const def = this.def, ps = this.players;
    const secs = this.fightT / 60;
    const par = def.par || 120;
    const timeS = secs <= par ? 20 : secs <= par * 1.4 ? 14 : secs <= par * 2 ? 8 : 3;
    const hpLeft = ps.reduce((s, p) => s + Math.max(0, p.hp), 0) / ps.length;
    const maxHp = ps[0].maxHp || 3;
    const hpS = Math.round(hpLeft / maxHp * 3) * 10;
    const parries = ps.reduce((s, p) => s + p.stats.parries, 0);
    const parS = Math.min(3, parries) / 3 * 20;
    const cards = ps.reduce((s, p) => s + p.stats.exs + p.stats.supers * 5, 0);
    const cardS = Math.min(6, cards) / 6 * 20;
    const score = Math.round(timeS + hpS + parS + cardS + 10);
    const grade = score >= 100 ? 'S' : score >= 95 ? 'A+' : score >= 88 ? 'A' : score >= 80 ? 'A-' : score >= 72 ? 'B+' : score >= 64 ? 'B' : score >= 56 ? 'B-' : score >= 48 ? 'C+' : score >= 40 ? 'C' : 'D';
    let sc = score; if (this.diff.key === 'facil') sc = Math.min(sc, 79);
    const g2 = this.diff.key === 'facil' ? (sc >= 72 ? 'B+' : grade) : grade;
    return { secs, par, hpLeft, maxHp, parries, cards, score: sc, grade: g2, diff: this.diff.key };
  },
  // ------------------------------------------------------------------ atualização
  update() {
    this.t++; this.stateT++;
    if (this.paused) { this.updatePause(); return; }
    if (Input.pausePressed() && (this.state === 'fight' || this.state === 'intro')) { this.paused = true; this.pauseSel = 0; SFX.click(); return; }
    if (FX.hitstop > 0) { FX.hitstop--; return; }
    if (this.state === 'knockout') {
      // câmera lenta no começo
      if (this.stateT < 90 && this.stateT % 3 !== 0) { FX.update(); return; }
      if (this.stateT % 9 === 0 && this.stateT < 150 && this.boss) {
        const bb = this.boss.boxes()[0]; const b = bb ? (bb.box || bb) : { x: this.boss.x - 50, y: this.boss.y - 200, w: 100, h: 200 };
        FX.boom(rand(b.x, b.x + b.w), rand(b.y, b.y + b.h), rand(0.6, 1.2)); SFX.explode(this.stateT % 27 === 0);
      }
      if (this.stateT === 230) {
        Iris.close(() => { Game.showResults(this.def, this.result, this.players); });
      }
    }
    if (this.state === 'intro') {
      if (this.stateT === 40) { this.banner = { text: 'PRONTO?', t: 0, size: 96 }; SFX.click(); }
      if (this.stateT === 100) { this.banner = { text: 'VALENDO!', t: 0, size: 130 }; SFX.ready(); FX.shake(6); }
      if (this.stateT >= 120) { this.state = 'fight'; this.stateT = 0; this.players.forEach((p) => (p.frozen = false)); }
    }
    if (this.state === 'fight') this.fightT++;
    if (this.state === 'gameover') {
      if (this.stateT > 70) this.updateGameOver();
    }
    if (this.def.update) this.def.update(this);
    for (const pl of this.platforms) if (pl.update) pl.update(pl, this);
    for (const p of this.players) p.update(this);
    if (this.boss) this.boss.update();
    for (const s of this.shots) s.update(this);
    this.shots = this.shots.filter((s) => !s.dead);
    for (const h of this.hazards) h.update(this);
    // colisões perigos x jogadores (e parry)
    for (const p of this.players) {
      if (p.dead) continue;
      for (const h of this.hazards) {
        if (h.dead) continue;
        // parry com área generosa (maior que o corpo)
        if (h.parry && p.parryT > 0 && h.harm !== false && h.hitsRect(p.parryBox)) {
          p.parrySuccess(this, h);
          if (h.onParry) h.onParry(h, this, p); else h.kill(this, true);
          continue;
        }
        if (!h.hits(p)) continue;
        if (p.hurt(this) && h.onHitPlayer) h.onHitPlayer(h, this, p);
      }
      // corpo do chefão machuca
      if (this.boss && !this.boss.dead && this.state === 'fight' && this.boss.harmBoxes) {
        for (const b of this.boss.harmBoxes()) if (rectHit(b, p.hurtbox)) { p.hurt(this); break; }
      }
      // reviver parceiro: parry no coração
      for (const q of this.players) {
        if (q === p || !q.dead) continue;
        const ht = q.heart;
        if (ht && p.parryT > 0 && circleRect(ht.x, ht.y, ht.r + 8, p.parryBox)) { p.parrySuccess(this, ht); q.revive(); }
      }
    }
    this.hazards = this.hazards.filter((h) => !h.dead);
    FX.update();
    if (this.banner) { this.banner.t++; if (this.banner.t > 50) this.banner = null; }
  },
  updatePause() {
    const items = 3;
    if (Input.menu('up')) { this.pauseSel = (this.pauseSel + items - 1) % items; SFX.menuMove(); }
    if (Input.menu('down')) { this.pauseSel = (this.pauseSel + 1) % items; SFX.menuMove(); }
    if (Input.pausePressed() && this.stateT > 2) { this.paused = false; return; }
    if (Input.menu('ok')) {
      SFX.menuOk();
      if (this.pauseSel === 0) this.paused = false;
      else if (this.pauseSel === 1) { this.paused = false; Game.startFight(this.def.id); }
      else { this.paused = false; Music.stop(0.3); Iris.close(() => Game.toMap()); }
    }
  },
  updateGameOver() {
    if (Input.menu('up') || Input.menu('down')) { this.goSel = 1 - this.goSel; SFX.menuMove(); }
    if (Input.menu('ok') && !Iris.busy()) {
      SFX.menuOk();
      if (this.goSel === 0) Iris.close(() => Game.startFight(this.def.id));
      else Iris.close(() => Game.toMap());
    }
  },
  // ------------------------------------------------------------------ desenho
  draw() {
    ctx.save();
    ctx.translate(FX.shakeX, FX.shakeY);
    if (this.def.drawBack) this.def.drawBack(this);
    if (this.boss && this.boss.drawBack) this.boss.drawBack();
    for (const pl of this.platforms) if (!pl.off) (pl.draw ? pl.draw(pl, this) : this.drawPlatform(pl));
    // chefão (com clarão ao levar tiro)
    if (this.boss) this.drawBoss();
    for (const h of this.hazards) if (!h.front) h.draw();
    for (const p of this.players) p.draw();
    for (const s of this.shots) s.draw();
    for (const h of this.hazards) if (h.front) h.draw();
    if (this.boss && this.boss.drawFront) this.boss.drawFront();
    FX.draw(0);
    if (this.def.drawFront) this.def.drawFront(this);
    ctx.restore();
    if (FX.flashA > 0.01) { ctx.save(); ctx.globalAlpha = FX.flashA; ctx.fillStyle = FX.flashCol; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    this.drawHUD();
    if (this.banner) this.drawBanner();
    if (this.state === 'intro' && this.stateT < 40) this.drawTitleCard();
    if (this.state === 'knockout' && this.stateT > 10) this.drawKnockout();
    if (this.state === 'gameover') this.drawGameOver();
    if (this.paused) this.drawPause();
  },
  drawBoss() {
    const b = this.boss;
    if (b.flash > 0 && !b.dead) {
      const off = Game.buffer;
      const oc = off.getContext('2d');
      oc.setTransform(1, 0, 0, 1, 0, 0); oc.clearRect(0, 0, W, H);
      ctxSwap(oc, () => b.draw());
      oc.globalCompositeOperation = 'source-atop'; oc.fillStyle = 'rgba(255,250,235,0.26)'; oc.fillRect(0, 0, W, H); oc.globalCompositeOperation = 'source-over';
      ctx.drawImage(off, 0, 0);
    } else b.draw();
  },
  drawPlatform(pl) {
    D.rrect(pl.x, pl.y, pl.w, pl.h || 18, 8, pl.col || PAL.tan, 4);
    ctx.save(); ctx.globalAlpha = 0.25; D.rrect(pl.x + 6, pl.y + 4, pl.w - 12, 5, 3, PAL.white, 0); ctx.restore();
  },
  drawHUD() {
    const ps = this.players;
    ps.forEach((p, i) => {
      const x0 = i === 0 ? 24 : W - 24 - 200, y0 = H - 66;
      ctx.save();
      // cartão de HP
      const hpCol = p.dead ? PAL.grey : p.hp <= 1 ? (Math.floor(this.t / 10) % 2 ? PAL.red : PAL.cream) : PAL.cream;
      D.rrect(x0, y0, 74, 44, 6, hpCol, 4);
      D.text(p.dead ? 'X_X' : 'HP ' + p.hp, x0 + 37, y0 + 23, 26, PAL.ink, { outline: 0 });
      // cartas de super
      for (let k = 0; k < 5; k++) {
        const fill = clamp((p.meter - k * METER_CARD) / METER_CARD, 0, 1);
        const cx = x0 + 86 + k * 22, cy = y0 + 2;
        ctx.save();
        if (fill >= 1) { ctx.translate(cx + 9, cy + 20); ctx.rotate(Math.sin(this.t * 0.1 + k) * 0.08); ctx.translate(-(cx + 9), -(cy + 20)); }
        D.rrect(cx, cy, 18, 40, 3, PAL.paper, 3);
        if (fill > 0) {
          ctx.save(); ctx.beginPath(); ctx.rect(cx, cy + 40 * (1 - fill), 18, 40 * fill); ctx.clip();
          D.rrect(cx, cy, 18, 40, 3, fill >= 1 ? (p.meter >= METER_MAX ? PAL.yellow : PAL.red) : PAL.orange, 0);
          ctx.restore();
          if (fill >= 1) D.text(p.char === 'tecla' ? '⌨' : '★', cx + 9, cy + 20, 12, PAL.cream, { outline: 0 });
        }
        D.rrect(cx, cy, 18, 40, 3, null, 3);
        ctx.restore();
      }
      D.text(p.C.full, x0 + 37, y0 - 12, 16, p.C.color, { outline: 4 });
      if (p.weapons && p.weapons.length > 1) { const wk = p.weapons[p.wIdx], wn = wk === 'padrao' ? p.C.shotName.toUpperCase() : WEAPONS[wk].name; const k = p.swapFlash > 0 ? 1 + p.swapFlash / 30 : 1; ctx.save(); ctx.translate(x0 + 150, y0 - 12); ctx.scale(k, k); D.text('Q ▸ ' + wn, 0, 0, 14, PAL.cream, { outline: 4 }); ctx.restore(); }
      ctx.restore();
    });
    // barra de vida do chefão (fina, estilo cartaz)
    if (this.boss && Save.data.settings.bossbar !== false && (this.state === 'fight' || this.state === 'intro')) {
      const b = this.boss, bw = 420, bx = W / 2 - bw / 2, by = H - 34;
      D.rrect(bx, by, bw, 16, 8, PAL.ink, 0);
      const f = clamp(b.hp / b.maxHp, 0, 1);
      if (f > 0) D.rrect(bx + 3, by + 3, (bw - 6) * f, 10, 5, PAL.red, 0);
      for (const ph of b.phaseAt) D.line(bx + bw * ph, by + 2, bx + bw * ph, by + 14, 2, PAL.cream);
      D.text(this.def.name + (this.diff.key !== 'normal' ? '  (' + this.diff.name + ')' : ''), W / 2, by - 14, 20, PAL.cream, { outline: 5 });
    }
  },
  drawBanner() {
    const b = this.banner, k = b.t / 50;
    const s = b.t < 8 ? easeBack(b.t / 8) : 1;
    ctx.save(); ctx.globalAlpha = k > 0.8 ? (1 - k) * 5 : 1;
    ctx.translate(W / 2, H / 2 - 40); ctx.scale(s, s); ctx.rotate(-0.05);
    D.text(b.text, 0, 0, b.size, PAL.cream, { outline: 14, shadow: true });
    ctx.restore();
  },
  drawTitleCard() {
    const k = 1 - this.stateT / 40;
    ctx.save(); ctx.globalAlpha = Math.min(1, k * 3);
    ctx.fillStyle = 'rgba(20,12,6,0.55)'; ctx.fillRect(0, H / 2 - 110, W, 190);
    D.text(this.def.name, W / 2, H / 2 - 50, 64, PAL.yellow, { outline: 10 });
    D.text(this.def.title, W / 2, H / 2 + 20, 28, PAL.cream, { font: 'slab', outline: 6 });
    ctx.restore();
  },
  drawKnockout() {
    const t = this.stateT - 10;
    const s = t < 12 ? easeBack(t / 12) * 1.0 : 1 + Math.sin(t * 0.1) * 0.02;
    ctx.save();
    if (t > 170) ctx.globalAlpha = Math.max(0, 1 - (t - 170) / 40);
    ctx.translate(W / 2, H / 2 - 30); ctx.scale(s, s); ctx.rotate(-0.06);
    D.text('NOCAUTE!', 0, 0, 150, PAL.yellow, { outline: 18, shadow: true });
    ctx.restore();
  },
  drawGameOver() {
    const t = this.stateT;
    ctx.save();
    ctx.globalAlpha = Math.min(1, t / 40);
    ctx.fillStyle = 'rgba(15,8,4,0.72)'; ctx.fillRect(0, 0, W, H);
    D.text('VOCÊ FOI', W / 2, 150, 60, PAL.cream, { outline: 10 });
    D.text('DESCONECTADO!', W / 2, 225, 92, PAL.red, { outline: 14, rot: -0.04 });
    // barra de progresso até o chefão
    const prog = this.boss ? 1 - this.boss.hp / this.boss.maxHp : 0;
    const bx = W / 2 - 300, by = 330;
    D.rrect(bx, by, 600, 26, 13, PAL.paper, 4);
    D.rrect(bx + 4, by + 4, Math.max(18, 592 * prog), 18, 9, PAL.green, 0);
    for (const ph of (this.boss ? this.boss.phaseAt : [])) D.circle(bx + 600 * (1 - ph), by + 13, 6, PAL.ink, 0);
    D.text('Progresso: ' + Math.round(prog * 100) + '%', W / 2, by + 60, 26, PAL.cream, { font: 'slab', outline: 5 });
    // jogador correndo na barra
    ctx.save(); ctx.translate(bx + 600 * prog, by - 6); ctx.scale(0.5, 0.5);
    D.circle(0, -20, 18, this.players[0].C.color, 3); ctx.restore();
    if (t > 70) {
      const opts = ['TENTAR DE NOVO', 'VOLTAR AO MAPA'];
      opts.forEach((o, i) => D.text((this.goSel === i ? '▶ ' : '') + o, W / 2, 490 + i * 60, this.goSel === i ? 40 : 32, this.goSel === i ? PAL.yellow : PAL.cream, { outline: 7 }));
    }
    ctx.restore();
  },
  drawPause() {
    ctx.save();
    ctx.fillStyle = 'rgba(15,8,4,0.6)'; ctx.fillRect(0, 0, W, H);
    D.rrect(W / 2 - 230, 170, 460, 360, 18, PAL.paper, 6);
    D.text('PAUSA', W / 2, 230, 64, PAL.red, { outline: 9 });
    ['CONTINUAR', 'RECOMEÇAR', 'SAIR PARA O MAPA'].forEach((o, i) => D.text((this.pauseSel === i ? '▶ ' : '') + o, W / 2, 320 + i * 62, this.pauseSel === i ? 40 : 32, this.pauseSel === i ? PAL.red : PAL.ink, { outline: this.pauseSel === i ? 6 : 0 }));
    ctx.restore();
  },
};

// troca temporária do contexto global (para desenhar em buffers)
function ctxSwap(newCtx, fn) {
  const old = ctx;
  ctx = newCtx;
  try { fn(); } finally { ctx = old; }
}

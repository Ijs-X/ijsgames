'use strict';
// ============================================================================
// Jogadores: TECLA (teclado) e CLIQUE (mouse)
// ============================================================================
const CHARS = {
  tecla: {
    name: 'Tecla', full: 'TECLA', color: PAL.red,
    shotName: 'Letras', exName: 'ENTER!', superName: 'TECLADO MECÂNICO',
    desc: 'Atira letras retas e fortes. EX: Enter gigante que atravessa tudo. Super: rajada de teclas.',
    fireRate: 8, shotDmg: 4.2,
  },
  clique: {
    name: 'Clique', full: 'CLIQUE', color: PAL.blue,
    shotName: 'Cliques', exName: 'DUPLO CLIQUE!', superName: 'ARRASTAR E SOLTAR',
    desc: 'Cliques teleguiados de curto alcance. EX: dois cursores gigantes. Super: invencível e dourado.',
    fireRate: 6, shotDmg: 2.75,
  },
};
const LETTERS = 'QWERTYUIOPASDFGHJKLZXCVBNM';

const PHYS = { run: 5.4, grav: 0.66, jump: -14.2, jumpCut: 0.45, maxFall: 15.5, dash: 12.5, dashT: 13, coyote: 6, buffer: 7 };
const METER_CARD = 100, METER_MAX = 500;

class Player {
  constructor(id, charKey, ctrl) {
    this.id = id; this.char = charKey; this.C = CHARS[charKey]; this.ctrl = ctrl;
    this.reset(id === 0 ? 260 : 340);
  }
  reset(x) {
    this.x = x; this.y = FLOOR; this.vx = 0; this.vy = 0; this.onGround = true; this.facing = 1;
    this.hp = 3; this.maxHp = 3; this.meter = 0; this.invuln = 0; this.state = 'normal'; this.t = 0;
    this.fireCd = 0; this.dashT = 0; this.dashCd = 0; this.airDash = true; this.parryT = 0; this.canParry = false;
    this.coyote = 0; this.jumpBuf = 0; this.duck = false; this.lock = false; this.aim = { x: 1, y: 0 };
    this.runPhase = 0; this.sx = 1; this.sy = 1; this.blink = 0; this.blinkT = randi(80, 200);
    this.dead = false; this.ghostY = 0; this.exT = 0; this.superT = 0; this.superKind = null;
    this.hurtFlash = 0; this.platform = null; this.dropT = 0; this.shotAlt = 0; this.stats = { parries: 0, hits: 0, exs: 0, supers: 0 };
    this.frozen = false; this.landT = 0; this.mouthT = 0; this.wind = 0; this.slowT = 0;
    this.parryCd = 0; this.spinA = 0; this.recoil = 0; this.lastShot = -99; this.stepPrev = 0; this.cheer = false; this.wave = false;
    // atualização 1.1: arma extra e amuleto
    this.charm = typeof Loadout !== 'undefined' ? Loadout.charm() : null;
    const w2 = typeof Loadout !== 'undefined' ? Loadout.weapon() : null;
    this.weapons = w2 ? ['padrao', w2] : ['padrao']; this.wIdx = 0; this.swapFlash = 0;
  }
  get hurtbox() {
    if (this.duck) return { x: this.x - 26, y: this.y - 36, w: 52, h: 34 };
    return { x: this.x - 18, y: this.y - 72, w: 36, h: 68 };
  }
  get parryBox() { const b = this.hurtbox, m = this.charm === 'parry' ? 46 : 26; return { x: b.x - m, y: b.y - m, w: b.w + m * 2, h: b.h + m * 2 }; }
  get center() { return { x: this.x, y: this.y - (this.duck ? 22 : 44) }; }
  input() {
    if (this.frozen) return { down: {}, pressed: {} };
    return Input.player(this.ctrl.scheme, this.ctrl.pad);
  }
  update(arena) {
    this.t++;
    if (this.dead) { this.updateGhost(arena); return; }
    // comemoração no nocaute / aceno na apresentação
    this.cheer = arena.state === 'knockout';
    this.wave = arena.state === 'intro';
    if (this.cheer) { this.frozen = true; if (this.onGround && this.t % 34 === 0) { this.vy = -8; this.onGround = false; this.sx = 0.8; this.sy = 1.25; } this.mouthT = 5; this.physics(arena, true); return; }
    const inp = this.input(), d = inp.down, p = inp.pressed;
    if (this.invuln > 0) this.invuln--;
    if (this.hurtFlash > 0) this.hurtFlash--;
    if (this.dashCd > 0) this.dashCd--;
    if (this.fireCd > 0) this.fireCd--;
    if (this.dropT > 0) this.dropT--;
    if (this.slowT > 0) this.slowT--;
    if (--this.blinkT <= 0) { this.blink = 8; this.blinkT = randi(90, 240); }
    if (this.blink > 0) this.blink--;
    if (this.mouthT > 0) this.mouthT--;

    // --- super em andamento
    if (this.state === 'super') { this.updateSuper(arena, d); this.physics(arena, true); return; }
    // --- pausa do EX (no ar fica parado um instante)
    if (this.state === 'ex') {
      if (--this.exT <= 0) this.state = 'normal';
      this.vx *= 0.7; this.vy = Math.min(this.vy, 0) * 0.5;
      this.physics(arena, true); return;
    }
    const dx = (d.right ? 1 : 0) - (d.left ? 1 : 0);
    const dy = (d.down ? 1 : 0) - (d.up ? 1 : 0);
    this.lock = !!d.lock;
    if (p.jump) this.jumpBuf = PHYS.buffer; else if (this.jumpBuf > 0) this.jumpBuf--;

    // --- dash
    if (this.state === 'dash') {
      this.dashT--;
      this.vx = this.facing * PHYS.dash; this.vy = 0;
      if (this.t % 2 === 0) FX.add({ x: this.x - this.facing * 20, y: this.y - 34 + rand(-14, 14), vx: -this.facing * 3, life: 10, size: 4, type: 'line', col: PAL.cream });
      if (this.dashT <= 0) { this.state = 'normal'; this.vx = this.facing * PHYS.run * 0.6; }
      this.physics(arena, true); return;
    }
    if (p.dash && this.dashCd <= 0 && (this.onGround || this.airDash)) {
      if (dx) this.facing = dx;
      this.state = 'dash'; this.dashT = PHYS.dashT; this.dashCd = this.charm === 'cafe' ? 17 : 26; if (!this.onGround) this.airDash = false;
      this.duck = false; SFX.dash(); FX.dust(this.x, this.y, 4, -this.facing);
      this.physics(arena, true); return;
    }

    // --- direção e mira
    this.duck = this.onGround && dy > 0 && !this.lock && dx === 0;
    if (this.onGround && dy > 0 && dx === 0 && this.jumpBuf > 0 && this.platform) { this.dropT = 14; this.jumpBuf = 0; this.onGround = false; this.platform = null; }
    let ax = dx, ay = dy;
    if (this.lock || !this.onGround) {
      if (ax === 0 && ay === 0) ax = this.facing;
    } else {
      if (ay > 0) { ay = 0; ax = this.facing; }       // agachado atira reto
      if (ay < 0 && ax === 0) { ax = 0; }             // pra cima
      if (ax === 0 && ay === 0) ax = this.facing;
    }
    if (dx) this.facing = dx;
    const L = Math.hypot(ax, ay) || 1; this.aim.x = ax / L; this.aim.y = ay / L;

    // --- andar
    const sp = PHYS.run * (this.slowT > 0 ? 0.55 : 1) * (this.charm === 'cafe' ? 1.15 : 1);
    let target = 0;
    if (!this.lock && !this.duck && !(this.onGround && dy < 0 && dx === 0)) target = dx * sp;
    this.vx = lerp(this.vx, target, this.onGround ? 0.45 : 0.3);
    this.vx += this.wind;

    // --- pulo / parry
    if (this.onGround) this.coyote = PHYS.coyote; else if (this.coyote > 0) this.coyote--;
    if (this.jumpBuf > 0 && this.coyote > 0 && !this.duck) {
      this.vy = PHYS.jump; this.onGround = false; this.coyote = 0; this.jumpBuf = 0; this.canParry = true; this.platform = null;
      SFX.jump(); FX.dust(this.x, this.y, 5); this.sx = 0.75; this.sy = 1.3;
    } else if (p.jump && !this.onGround && this.parryCd <= 0 && this.coyote <= 0) {
      // parry: pode tentar de novo no mesmo pulo depois de um instante
      this.parryT = this.charm === 'parry' ? 32 : 22; this.parryCd = 26; this.jumpBuf = 0;
    }
    if (this.parryCd > 0) this.parryCd--;
    if (!d.jump && this.vy < -4 && this.parryT <= 0) this.vy *= 0.975;
    if (this.parryT > 0) this.parryT--;

    // --- trocar arma
    if (this.swapFlash > 0) this.swapFlash--;
    if (p.swap && this.weapons.length > 1) {
      this.wIdx = (this.wIdx + 1) % this.weapons.length; this.swapFlash = 20; this.fireCd = Math.max(this.fireCd, 6); SFX.menuMove();
      const wk = this.weapons[this.wIdx];
      FX.textPop(this.x, this.y - 105, wk === 'padrao' ? this.C.shotName.toUpperCase() : WEAPONS[wk].name, PAL.cream, 22);
    }
    // --- tiro
    if (d.shoot && this.fireCd <= 0) this.shoot(arena);
    // --- EX / super
    if (p.ex) {
      if (this.meter >= METER_MAX) this.startSuper(arena);
      else if (this.meter >= METER_CARD) this.doEx(arena);
    }
    this.physics(arena, false);
  }
  physics(arena, noGravCtrl) {
    if (this.state !== 'dash') { this.vy += PHYS.grav; if (this.vy > PHYS.maxFall) this.vy = PHYS.maxFall; }
    const prevY = this.y;
    this.x += this.vx; this.y += this.vy;
    const minX = arena.minX + 22, maxX = arena.maxX - 22;
    if (this.x < minX) { this.x = minX; this.vx = 0; }
    if (this.x > maxX) { this.x = maxX; this.vx = 0; }
    const was = this.onGround;
    this.onGround = false;
    // plataformas (só por cima)
    if (this.vy >= 0 && this.dropT <= 0) {
      for (const pl of arena.platforms) {
        if (pl.off) continue;
        if (this.x > pl.x - 14 && this.x < pl.x + pl.w + 14 && prevY <= pl.y + 2 && this.y >= pl.y) {
          this.y = pl.y; this.vy = 0; this.onGround = true; this.platform = pl;
          if (pl.vx) this.x += pl.vx; if (pl.vy) this.y += pl.vy;
          break;
        }
      }
    }
    if (!this.onGround) this.platform = null;
    const fl = arena.floorY(this.x);
    if (fl != null && this.y >= fl) { this.y = fl; this.vy = 0; this.onGround = true; }
    if (this.y > H + 200) { this.y = arena.floorY(this.x) || FLOOR; this.hurt(arena, true); }
    if (this.onGround && !was) {
      this.airDash = true; this.canParry = false; this.parryT = 0; this.parryCd = 0;
      this.sx = 1.3; this.sy = 0.72; if (prevY < this.y - 2 || this.t > 2) { SFX.land(); FX.dust(this.x, this.y, 4); }
    }
    this.sx = lerp(this.sx, 1, 0.2); this.sy = lerp(this.sy, 1, 0.2);
    // poeirinha a cada passo
    const step = Math.floor(this.runPhase / Math.PI);
    if (step !== this.stepPrev) { if (this.onGround && Math.abs(this.vx) > 1.5) { FX.dust(this.x - this.facing * 8, this.y, 1, -this.facing); this.sy = 0.94; this.sx = 1.05; } this.stepPrev = step; }
    // giro no ar (cambalhota) quando não está atirando; parry gira rápido
    if (this.parryT > 0) this.spinA += 0.62;
    else if (!this.onGround && this.state === 'normal' && this.t - this.lastShot > 14 && !this.lock) this.spinA += 0.3;
    else { const tgt = Math.round(this.spinA / TAU) * TAU; this.spinA = lerp(this.spinA, tgt, 0.35); if (Math.abs(this.spinA - tgt) < 0.05) this.spinA = 0; }
    this.recoil *= 0.7;
    if (this.onGround && Math.abs(this.vx) > 0.6) this.runPhase += Math.abs(this.vx) * 0.055;
    else this.runPhase = lerp(this.runPhase, Math.round(this.runPhase / Math.PI) * Math.PI, 0.2);
    this.wind = 0;
  }
  handPos() {
    const c = this.center;
    const sy = this.duck ? c.y + 4 : this.y - 62;
    return { x: this.x + this.aim.x * 34, y: sy + this.aim.y * 30 };
  }
  shoot(arena) {
    const hp = this.handPos();
    const a = Math.atan2(this.aim.y, this.aim.x);
    const wk = this.weapons ? this.weapons[this.wIdx] : 'padrao';
    if (wk !== 'padrao') { this.shootAlt(arena, wk, hp, a); return; }
    this.shotAlt = (this.shotAlt + 1) % 2;
    if (this.char === 'tecla') {
      const off = this.shotAlt ? 5 : -5;
      arena.addShot(new PShot(this, hp.x - Math.sin(a) * off, hp.y + Math.cos(a) * off, Math.cos(a) * 17, Math.sin(a) * 17, CHARS.tecla.shotDmg, 'letter'));
      SFX.shootTecla();
    } else {
      const spr = rand(-0.12, 0.12);
      arena.addShot(new PShot(this, hp.x, hp.y, Math.cos(a + spr) * 13, Math.sin(a + spr) * 13, CHARS.clique.shotDmg, 'cursor'));
      SFX.shootClique();
    }
    this.fireCd = this.C.fireRate; this.lastShot = this.t; this.recoil = 1;
    FX.add({ x: hp.x, y: hp.y, life: 5, size: 9, type: 'spark', col: PAL.white });
  }
  shootAlt(arena, wk, hp, a) {
    const k = this.char === 'tecla' ? 1 : 0.9; // os dois personagens ficam parecidos com as armas extras
    if (wk === 'espalha') {
      for (const da of [-0.22, 0, 0.22]) {
        const s = new PShot(this, hp.x, hp.y, Math.cos(a + da) * 15, Math.sin(a + da) * 15, 2.6 * k, 'spam');
        s.life = 21; s.r = 12; arena.addShot(s);
      }
      SFX.shootTecla();
    } else if (wk === 'missil') {
      const s = new PShot(this, hp.x, hp.y, Math.cos(a) * 9, Math.sin(a) * 9, 4.0 * k, 'missil');
      s.life = 140; s.r = 11; s.homing = 0.7; arena.addShot(s);
      SFX.shootClique();
    } else if (wk === 'usb') {
      const s = new PShot(this, hp.x, hp.y, Math.cos(a) * 24, Math.sin(a) * 24, 5.2 * k, 'usb');
      s.life = 60; s.r = 9; s.pierce = true; arena.addShot(s);
      SFX.shootTecla();
    }
    this.fireCd = WEAPONS[wk].rate; this.lastShot = this.t; this.recoil = 1;
    FX.add({ x: hp.x, y: hp.y, life: 5, size: 9, type: 'spark', col: PAL.white });
  }
  doEx(arena) {
    this.meter -= METER_CARD; this.stats.exs++;
    const hp = this.handPos(), a = Math.atan2(this.aim.y, this.aim.x);
    if (this.char === 'tecla') {
      const s = new PShot(this, hp.x, hp.y, Math.cos(a) * 10, Math.sin(a) * 10, 34, 'enter');
      s.pierce = true; s.r = 34; s.life = 160; arena.addShot(s);
    } else {
      for (let k = -1; k <= 1; k += 2) {
        const s = new PShot(this, hp.x, hp.y + k * 12, Math.cos(a + k * 0.5) * 9, Math.sin(a + k * 0.5) * 9, 20, 'bigcursor');
        s.r = 24; s.life = 200; s.homing = 0.35; arena.addShot(s);
      }
    }
    this.state = 'ex'; this.exT = 14; this.vx = -this.aim.x * 4;
    this.mouthT = 30;
    SFX.ex(); FX.shake(5); FX.ring(hp.x, hp.y, 30, PAL.yellow, 14);
    FX.textPop(this.x, this.y - 100, this.C.exName, PAL.yellow, 30);
  }
  startSuper(arena) {
    this.meter = 0; this.stats.supers++;
    this.state = 'super'; this.superKind = this.char;
    this.superT = this.char === 'tecla' ? 100 : 230; this.invuln = Math.max(this.invuln, 10);
    this.mouthT = 60;
    SFX.superMove(); FX.shake(10); FX.flash(0.6, PAL.yellow);
    FX.textPop(this.x, this.y - 120, this.C.superName, PAL.yellow, 38);
    if (this.char === 'clique') {
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * TAU;
        const s = new PShot(this, this.x + Math.cos(a) * 30, this.y - 40 + Math.sin(a) * 30, Math.cos(a) * 8, Math.sin(a) * 8, 11, 'bigcursor');
        s.r = 18; s.life = 220; s.homing = 0.45; arena.addShot(s);
      }
    }
  }
  updateSuper(arena, d) {
    this.superT--;
    this.invuln = Math.max(this.invuln, 2);
    if (this.superKind === 'tecla') {
      this.vx = 0; this.vy = Math.min(this.vy, 0.5);
      if (this.superT < 85 && this.superT > 8) {
        // feixe de teclas: dano contínuo em tudo na frente
        const by = this.y - 62, x0 = this.x + this.facing * 30;
        const beam = this.facing > 0 ? { x: x0, y: by - 46, w: W, h: 92 } : { x: x0 - W, y: by - 46, w: W, h: 92 };
        for (const tg of arena.targets()) if (rectHit(beam, tg.box)) { tg.ref.damage(3.4, this, tg.part); }
        for (const h of arena.hazards) if (h.shootable && h.box && rectHit(beam, h.box)) h.damage(3.4, this);
        if (this.t % 2 === 0) FX.add({ x: x0 + this.facing * rand(0, 600), y: by + rand(-40, 40), vx: this.facing * 22, life: 14, size: 30, type: 'bit', str: choose(LETTERS), col: PAL.cream, drag: 1 });
        if (this.t % 6 === 0) { SFX.shootTecla(); FX.shake(3); }
      }
    } else {
      const inp = this.input().down;
      const dx = (inp.right ? 1 : 0) - (inp.left ? 1 : 0);
      if (dx) this.facing = dx;
      this.vx = lerp(this.vx, dx * PHYS.run * 1.35, 0.3);
      if (inp.jump && this.onGround) { this.vy = PHYS.jump; this.onGround = false; SFX.jump(); }
      for (const tg of arena.targets()) if (rectHit(this.hurtbox, tg.box)) tg.ref.damage(1.6, this, tg.part);
      if (this.t % 3 === 0) FX.add({ x: this.x + rand(-26, 26), y: this.y - rand(10, 70), vy: -1, life: 20, size: rand(4, 8), type: 'star', col: PAL.yellow });
    }
    if (this.superT <= 0) { this.state = 'normal'; this.invuln = 40; }
  }
  gainMeter(v, raw) {
    if (this.dead) return;
    if (!raw && this.charm === 'turbo') v *= 1.4;
    const before = Math.floor(this.meter / METER_CARD);
    this.meter = Math.min(METER_MAX, this.meter + v);
    if (Math.floor(this.meter / METER_CARD) > before) SFX.card();
  }
  parrySuccess(arena, obj) {
    this.parryT = 0; this.parryCd = 0; this.canParry = true; this.airDash = true;
    this.vy = -12.5; this.stats.parries++;
    this.gainMeter(METER_CARD, true);
    FX.hitstop = 7; FX.ring(obj.x, obj.y, 30, PAL.pink, 16, 7);
    FX.burst(obj.x, obj.y, 10, { type: 'star', col: PAL.pink, min: 3, max: 8, life0: 16, life1: 26 });
    SFX.parry();
  }
  hurt(arena, force) {
    if (this.dead) return false;
    if (!force && (this.invuln > 0 || this.state === 'super' || (this.state === 'dash' && this.charm === 'fantasma'))) return false;
    this.hp--; this.stats.hits++;
    this.invuln = 120; this.hurtFlash = 14;
    this.vy = -7; this.vx = -this.facing * 3; this.onGround = false;
    if (this.state === 'dash' || this.state === 'ex') this.state = 'normal';
    SFX.hurt(); FX.shake(9); FX.flash(0.35, '#ff3b30');
    FX.burst(this.x, this.y - 40, 10, { type: 'star', col: PAL.yellow, min: 3, max: 7 });
    if (this.hp <= 0) this.die(arena);
    return true;
  }
  die(arena) {
    this.dead = true; this.ghostY = this.y - 40; this.ghostX = this.x; this.state = 'dead';
    SFX.death(); FX.boom(this.x, this.y - 40, 0.8);
    arena.onPlayerDeath(this);
  }
  updateGhost(arena) {
    this.ghostY -= 0.75; this.ghostX += Math.sin(this.t * 0.05) * 0.8;
  }
  revive() {
    this.dead = false; this.hp = 1; this.state = 'normal'; this.invuln = 150;
    this.x = clamp(this.ghostX, 60, W - 60); this.y = this.ghostY + 40; this.vy = -4;
    SFX.revive(); FX.ring(this.x, this.y - 40, 40, PAL.pink, 20);
  }
  // coração do fantasma (para reviver no coop) — pode levar parry
  get heart() { return this.dead ? { x: this.ghostX, y: this.ghostY + 30, r: 16 } : null; }

  // ------------------------------------------------------------------ desenho
  draw() {
    if (this.dead) { this.drawGhost(); return; }
    if (this.invuln > 0 && this.state !== 'super' && Math.floor(this.invuln / 4) % 2 === 0 && this.invuln < 115) ctx.globalAlpha = 0.45;
    const sh = this.y < FLOOR ? 0.25 * clamp(1 - (FLOOR - this.y) / 400, 0, 1) : 0.28;
    if (this.onGround) D.shadow(this.x, this.y + 2, 28, sh);
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.scale(this.sx * this.facing * 1.15, this.sy * 1.15);
    const running = this.onGround && Math.abs(this.vx) > 0.6 && !this.duck && this.state === 'normal';
    if (running) ctx.rotate(0.1 + Math.sin(this.runPhase * 2) * 0.03);
    else if (this.onGround && this.state === 'normal' && !this.duck) { const br = Math.sin(this.t * 0.09) * 0.025; ctx.scale(1 - br, 1 + br); }
    if (this.state === 'dash') { ctx.rotate(0.22); if (this.charm === 'fantasma') ctx.globalAlpha = 0.5; }
    if (this.spinA) { ctx.translate(0, -44); ctx.rotate(this.spinA); ctx.translate(0, 44); }
    if (this.parryT > 0) { ctx.save(); ctx.globalAlpha = 0.45; D.circle(0, -44, 54, PAL.pink, 0); ctx.restore(); }
    if (this.state === 'super' && this.char === 'clique') {
      ctx.save(); ctx.globalAlpha = 0.35 + Math.sin(this.t * 0.4) * 0.15; D.circle(0, -40, 58, PAL.yellow, 0); ctx.restore();
    }
    if (this.char === 'tecla') this.drawTecla(); else this.drawClique();
    ctx.restore();
    ctx.globalAlpha = 1;
    // tecla: feixe do super
    if (this.state === 'super' && this.char === 'tecla' && this.superT < 85 && this.superT > 8) this.drawBeam();
    if (this.parryT > 0) {
      ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = PAL.pink; ctx.lineWidth = 4; ctx.setLineDash([8, 6]);
      ctx.beginPath(); ctx.arc(this.x, this.y - 36, 40, this.t * 0.3, this.t * 0.3 + TAU); ctx.stroke(); ctx.restore();
    }
  }
  drawBeam() {
    const by = this.y - 62, x0 = this.x + this.facing * 30;
    const w = W * 1.2, k = Math.min(1, (85 - this.superT) / 6) * Math.min(1, (this.superT - 8) / 6);
    const hh = 46 * k + Math.sin(this.t * 0.9) * 4;
    ctx.save();
    ctx.translate(x0, by); ctx.scale(this.facing, 1);
    D.rrect(0, -hh, w, hh * 2, hh, PAL.cream, 6);
    D.rrect(0, -hh * 0.55, w, hh * 1.1, hh * 0.55, PAL.white, 0);
    // fileira de teclas desfilando
    ctx.save(); ctx.beginPath(); ctx.rect(0, -hh, w, hh * 2); ctx.clip();
    for (let i = 0; i < 24; i++) {
      const xx = ((i * 64 + this.t * 26) % (w + 64)) - 32;
      D.rrect(xx, -18, 40, 36, 6, PAL.paper, 3);
      D.text(LETTERS[(i * 7) % 26], xx + 20, 0, 24, PAL.ink, { outline: 0 });
    }
    ctx.restore();
    ctx.restore();
  }
  drawGhost() {
    const x = this.ghostX, y = this.ghostY, t = this.t;
    ctx.save(); ctx.globalAlpha = 0.75;
    ctx.translate(x, y + Math.sin(t * 0.08) * 4);
    // alma: versão translúcida subindo com auréola
    D.ellipse(0, -46, 26, 6, null, 3);
    ctx.globalAlpha = 0.55;
    if (this.char === 'tecla') D.rrect(-34, -24, 68, 38, 10, '#e8f1ff', 3); else D.ellipse(0, -6, 22, 28, '#e8f1ff', 3);
    D.pieEye(-10, -10, 6, 8, 0, -1, 0.5); D.pieEye(10, -10, 6, 8, 0, -1, 0.5);
    ctx.restore();
    // coração para dar parry
    const h = this.heart;
    if (h) {
      ctx.save(); ctx.translate(h.x, h.y); const s = 1 + Math.sin(t * 0.2) * 0.1; ctx.scale(s, s);
      ctx.beginPath(); ctx.moveTo(0, 12); ctx.bezierCurveTo(-24, -6, -12, -22, 0, -10); ctx.bezierCurveTo(12, -22, 24, -6, 0, 12);
      D.fs(PAL.pink, 3); ctx.restore();
    }
  }
  // pose comum dos membros
  limbs(shX, shY, hipX, hipY, legCol, shoeCol, armCol, scale) {
    const run = this.onGround && Math.abs(this.vx) > 0.6 && !this.duck;
    const air = !this.onGround;
    const ph = this.runPhase;
    let f1, f2;
    if (this.duck) { f1 = [-16, 0]; f2 = [16, 0]; }
    else if (this.state === 'dash') { f1 = [-26, -14]; f2 = [-6, -10]; }
    else if (air) { f1 = [-12, -10 + (this.vy < 0 ? -6 : 2)]; f2 = [14, -16 + (this.vy < 0 ? -4 : 4)]; }
    else if (run) { f1 = [Math.sin(ph) * 18, -Math.max(0, Math.cos(ph)) * 12]; f2 = [Math.sin(ph + Math.PI) * 18, -Math.max(0, Math.cos(ph + Math.PI)) * 12]; }
    else { f1 = [-11, 0]; f2 = [11, 0]; }
    // perna de trás
    D.noodle(-hipX, hipY, f1[0], f1[1] - 4, 6, 7, legCol);
    D.shoe(f1[0] + 2, f1[1], 1.05 * scale, 1, shoeCol);
    D.noodle(hipX, hipY, f2[0], f2[1] - 4, -6, 7, legCol);
    D.shoe(f2[0] + 2, f2[1], 1.05 * scale, 1, shoeCol);
  }
  arms(shBackX, shFrontX, shY, col) {
    // braço de trás balança, braço da frente aponta pra mira (em coordenadas locais: facing já aplicado)
    const ax = this.aim.x * this.facing, ay = this.aim.y;
    if (this.cheer || this.hurtFlash > 0) {
      const w = Math.sin(this.t * 0.5) * 6;
      D.noodle(shBackX, shY, shBackX - 14, shY - 36 + w, 6, 6, col); D.glove(shBackX - 14, shY - 40 + w, 1, -Math.PI / 2 - 0.3, false);
      D.noodle(shFrontX, shY, shFrontX + 14, shY - 36 - w, -6, 6, col); D.glove(shFrontX + 14, shY - 40 - w, 1, -Math.PI / 2 + 0.3, false);
      return;
    }
    if (this.wave) {
      const w = Math.sin(this.t * 0.35) * 0.5;
      D.noodle(shBackX, shY, shBackX - 6, shY + 22, 5, 6, col); D.glove(shBackX - 6, shY + 24, 0.95, Math.PI * 0.6, true);
      D.noodle(shFrontX, shY, shFrontX + 16, shY - 30, -8, 6, col); D.glove(shFrontX + 16, shY - 34, 1.05, -Math.PI / 2 + w, false);
      return;
    }
    if (this.parryT > 0) {
      // tapa de parry: mão aberta bem esticada
      D.noodle(shBackX, shY, shBackX - 22, shY - 10, 6, 6, col); D.glove(shBackX - 24, shY - 12, 1, Math.PI, true);
      D.noodle(shFrontX, shY, shFrontX + 34, shY - 6, -6, 6, col); D.glove(shFrontX + 36, shY - 8, 1.35, -0.2, false, '#ffd1e6');
      return;
    }
    const running = this.onGround && Math.abs(this.vx) > 0.6 && !this.duck;
    if (running && this.fireCd <= 0 && this.t - this.lastShot > 10 && !this.lock) {
      const s = Math.sin(this.runPhase);
      D.noodle(shBackX, shY, shBackX - 4 - s * 16, shY + 20, 5, 6, col); D.glove(shBackX - 4 - s * 16, shY + 22, 0.95, Math.PI * 0.55, true);
      D.noodle(shFrontX, shY, shFrontX + 4 + s * 16, shY + 20, -5, 6, col); D.glove(shFrontX + 4 + s * 16, shY + 22, 1, Math.PI * 0.4, true);
      return;
    }
    const sw = Math.sin(this.runPhase) * 10;
    const backHand = this.state === 'dash' ? [shBackX - 26, shY + 2] : this.onGround ? [shBackX - 6 - sw * 0.6, shY + 22] : [shBackX - 18, shY - 14];
    D.noodle(shBackX, shY, backHand[0], backHand[1], 5, 6, col);
    D.glove(backHand[0], backHand[1], 0.95, Math.PI * 0.6, true);
    const rk = this.recoil * 7;
    const hx = shFrontX + ax * (26 - rk), hy = shY + ay * (24 - rk) + (this.duck ? 8 : 0);
    D.noodle(shFrontX, shY, hx, hy, -4, 6, col);
    const shooting = this.fireCd > 0 || this.state === 'ex';
    D.glove(hx, hy, 1.05, Math.atan2(ay, ax), !shooting && this.state !== 'ex');
  }
  face(ex, ey, er, mx, my, mw) {
    const lookY = this.aim.y * 0.8, lookX = 0.6;
    const hurt = this.hurtFlash > 0;
    if (hurt) {
      D.line(ex - er - 5, ey - 6, ex - er + 7, ey + 6, 4); D.line(ex - er - 5, ey + 6, ex - er + 7, ey - 6, 4);
      D.line(ex + er - 7, ey - 6, ex + er + 5, ey + 6, 4); D.line(ex + er - 7, ey + 6, ex + er + 5, ey - 6, 4);
      D.mouth(mx, my, mw, 0.7, -0.6, false, false);
      return;
    }
    const bl = this.blink > 0 ? 1 : this.state === 'dash' ? 0.4 : 0;
    D.pieEye(ex - er, ey, er * 0.78, er, lookX, lookY, bl, this.fireCd > 0 ? -1 : 0);
    D.pieEye(ex + er, ey, er * 0.78, er, lookX, lookY, bl, this.fireCd > 0 ? 1 : 0);
    const open = this.mouthT > 0 ? 0.7 : this.fireCd > 0 ? 0.3 : !this.onGround ? 0.25 : 0.05;
    D.mouth(mx, my, mw, open, 0.8, open > 0.2, open > 0.2);
  }
  drawTecla() {
    const t = this.t;
    const bob = this.onGround && Math.abs(this.vx) > 0.6 ? Math.abs(Math.sin(this.runPhase)) * -4 : Math.sin(t * 0.08) * 1.2;
    const by = this.duck ? -26 : -56 + bob;
    // cabo enrolado (rabo)
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-36, by + 6);
    for (let i = 0; i < 26; i++) { const k = i / 25; ctx.lineTo(-36 - k * 26 + Math.sin(k * 18 + t * 0.2) * 4, by + 6 + k * 18 + Math.cos(k * 18 + t * 0.2) * 4); }
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = PAL.grey; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    this.limbs(0, 0, 12, by + 18, PAL.ink, PAL.brown, PAL.ink, 1);
    // corpo: teclado
    ctx.save(); ctx.translate(0, by); ctx.rotate(this.state === 'dash' ? 0.18 : this.vx * 0.012);
    const bw = 84, bh = this.duck ? 34 : 44;
    D.rrect(-bw / 2, -bh / 2, bw, bh, 11, PAL.cream, 4);
    D.rrect(-bw / 2 + 5, -bh / 2 + 5, bw - 10, bh * 0.58, 6, PAL.tan, 3);
    // teclas
    for (let r = 0; r < 2; r++) for (let c = 0; c < 7; c++) {
      const kx = -bw / 2 + 9 + c * 10.4 + (r ? 4 : 0), ky = -bh / 2 + 8 + r * 9;
      if (r === 0 && (c === 1 || c === 5)) continue; // lugar dos olhos
      D.rrect(kx, ky, 8.5, 7, 2, PAL.paper, 2);
    }
    // nariz: tecla Enter vermelha
    D.poly([4, -bh / 2 + 15, 14, -bh / 2 + 15, 14, -bh / 2 + 30, -2, -bh / 2 + 30, -2, -bh / 2 + 23, 4, -bh / 2 + 23], PAL.red, 3);
    D.shine(9, -bh / 2 + 18, 3);
    ctx.restore();
    this.face(-1, by - bh / 2 - 2, 12, 4, by + bh / 2 - 8, 26);
    this.arms(-30, 32, by + 2, PAL.ink);
  }
  drawClique() {
    const t = this.t;
    const bob = this.onGround && Math.abs(this.vx) > 0.6 ? Math.abs(Math.sin(this.runPhase)) * -4 : Math.sin(t * 0.08) * 1.2;
    const by = this.duck ? -26 : -54 + bob;
    // cabo / rabo
    ctx.save(); ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-18, by + 20);
    ctx.bezierCurveTo(-40, by + 30, -46, by - 4 + Math.sin(t * 0.15) * 6, -60, by + 6 + Math.cos(t * 0.15) * 6);
    ctx.strokeStyle = PAL.ink; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = PAL.lightgrey; ctx.lineWidth = 3; ctx.stroke(); ctx.restore();
    this.limbs(0, 0, 10, by + 22, PAL.ink, PAL.red, PAL.ink, 1);
    ctx.save(); ctx.translate(0, by); ctx.rotate(this.state === 'dash' ? 0.25 : this.vx * 0.015);
    const rx = 25, ry = this.duck ? 22 : 31;
    const bodyCol = this.state === 'super' ? PAL.gold : '#86aed6';
    D.ellipse(0, 0, rx, ry, bodyCol, 4);
    // botões (parte de cima)
    ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, rx, ry, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = PAL.cream; ctx.fillRect(-rx, -ry, rx * 2, ry * 0.62);
    ctx.restore();
    D.ellipse(0, 0, rx, ry, null, 4);
    D.line(-rx + 2, -ry * 0.38, rx - 2, -ry * 0.38, 3.5);
    D.line(0, -ry + 2, 0, -ry * 0.38, 3.5);
    // rodinha vermelha
    D.rrect(-5, -ry * 0.92, 10, 15, 5, PAL.red, 3);
    D.line(-3, -ry * 0.92 + 5, 3, -ry * 0.92 + 5, 2); D.line(-3, -ry * 0.92 + 9, 3, -ry * 0.92 + 9, 2);
    D.shine(-12, -ry * 0.6, 4);
    ctx.restore();
    this.face(1, by + 2, 9.5, 3, by + 18, 18);
    this.arms(-22, 24, by + 4, PAL.ink);
  }
}

// ============================================================================
// Projéteis dos jogadores
// ============================================================================
class PShot {
  constructor(owner, x, y, vx, vy, dmg, kind) {
    this.owner = owner; this.x = x; this.y = y; this.vx = vx; this.vy = vy; this.dmg = dmg; this.kind = kind;
    this.life = kind === 'cursor' ? 26 : 90; this.r = kind === 'letter' ? 11 : 10; this.dead = false; this.pierce = false;
    this.hitSet = new Set(); this.homing = kind === 'cursor' ? 0.9 : 0; this.t = 0;
    this.ch = choose(LETTERS); this.rot = rand(-0.3, 0.3);
  }
  update(arena) {
    this.t++;
    if (this.homing) {
      let best = null, bd = 1e9;
      for (const tg of arena.targets()) {
        const cx = tg.box.x + tg.box.w / 2, cy = tg.box.y + tg.box.h / 2, dd = dist(this.x, this.y, cx, cy);
        if (dd < bd) { bd = dd; best = { x: cx, y: cy }; }
      }
      if (best && bd < (this.kind === 'cursor' ? 520 : 2000)) {
        const sp = Math.hypot(this.vx, this.vy);
        const cur = Math.atan2(this.vy, this.vx), want = angTo(this.x, this.y, best.x, best.y);
        let da = want - cur; while (da > Math.PI) da -= TAU; while (da < -Math.PI) da += TAU;
        const na = cur + clamp(da, -this.homing * 0.25, this.homing * 0.25);
        this.vx = Math.cos(na) * sp; this.vy = Math.sin(na) * sp;
      }
    }
    this.x += this.vx; this.y += this.vy;
    if (--this.life <= 0 || this.x < -80 || this.x > W + 80 || this.y < -120 || this.y > H + 80) {
      this.dead = true;
      if (this.kind === 'cursor' && this.life <= 0) FX.add({ x: this.x, y: this.y, life: 8, size: 6, type: 'spark', col: PAL.white });
      return;
    }
    if (this.kind === 'enter' && this.t % 3 === 0) FX.add({ x: this.x, y: this.y, vx: -this.vx * 0.1, vy: rand(-1, 1), life: 14, size: 10, type: 'puff', col: PAL.cream });
    // acerta alvos
    for (const tg of arena.targets()) {
      const hk = this.kind === 'usb' ? tg.ref : (tg.part || tg.ref);
      if (this.hitSet.has(hk)) continue;
      if (circleRect(this.x, this.y, this.r, tg.box)) {
        tg.ref.damage(this.dmg, this.owner, tg.part);
        this.owner.gainMeter(this.dmg * (this.kind === 'enter' || this.kind === 'bigcursor' ? 0 : 0.34));
        if (this.pierce) { this.hitSet.add(hk); if (this.kind === 'usb') { FX.pop(this.x, this.y, PAL.yellow); SFX.hitBoss(); } else { FX.boom(this.x, this.y, 0.6); SFX.explode(false); } }
        else { this.dead = true; FX.pop(this.x, this.y, this.kind === 'cursor' ? PAL.white : PAL.cream); SFX.hitBoss(); return; }
      }
    }
    for (const h of arena.hazards) {
      if (!h.shootable || h.dead || !h.box) continue;
      if (circleRect(this.x, this.y, this.r, h.box)) {
        h.damage(this.dmg, this.owner);
        if (!this.pierce) { this.dead = true; FX.pop(this.x, this.y); return; }
      }
    }
  }
  draw() {
    const a = Math.atan2(this.vy, this.vx);
    ctx.save(); ctx.translate(this.x, this.y);
    if (this.kind === 'letter') {
      ctx.rotate(this.rot + Math.sin(this.t * 0.5) * 0.1);
      D.rrect(-12, -12, 24, 24, 5, PAL.paper, 3);
      D.text(this.ch, 0, 1, 18, PAL.ink, { outline: 0 });
    } else if (this.kind === 'cursor' || this.kind === 'bigcursor') {
      ctx.rotate(a + Math.PI * 0.75);
      const s = this.kind === 'bigcursor' ? 2.2 : 1;
      ctx.scale(s, s);
      D.poly([0, 0, 0, 18, 4.5, 14, 8, 21, 11, 19.5, 7.5, 13, 13, 13], this.kind === 'bigcursor' ? PAL.yellow : PAL.white, 2.5);
    } else if (this.kind === 'enter') {
      ctx.rotate(a);
      const s = 1 + Math.sin(this.t * 0.4) * 0.06; ctx.scale(s, s);
      D.poly([-30, -26, 30, -26, 30, 26, -36, 26, -36, 0, -30, 0], PAL.red, 5);
      D.text('ENTER', -2, 6, 17, PAL.cream, { outline: 4 });
      D.shine(14, -14, 6);
    } else if (this.kind === 'spam') {
      ctx.rotate(a);
      D.rrect(-11, -8, 22, 16, 3, PAL.white, 3);
      ctx.beginPath(); ctx.moveTo(-10, -7); ctx.lineTo(0, 2); ctx.lineTo(10, -7); D.ink(2.5); ctx.stroke();
    } else if (this.kind === 'missil') {
      ctx.rotate(a);
      D.poly([-12, -6, 6, -6, 15, 0, 6, 6, -12, 6], PAL.red, 3);
      D.poly([-12, -6, -17, -11, -8, -6], PAL.cream, 2); D.poly([-12, 6, -17, 11, -8, 6], PAL.cream, 2);
      if (this.t % 2 === 0) FX.add({ x: this.x - Math.cos(a) * 16, y: this.y - Math.sin(a) * 16, life: 12, size: 7, type: 'puff', col: PAL.lightgrey });
    } else if (this.kind === 'usb') {
      ctx.rotate(a);
      ctx.save(); ctx.globalAlpha = 0.45; D.rrect(-34, -7, 50, 14, 7, PAL.yellow, 0); ctx.restore();
      D.rrect(-8, -6, 20, 12, 2, PAL.lightgrey, 3); D.rrect(12, -4, 8, 8, 1, PAL.yellow, 2);
    }
    ctx.restore();
  }
}

'use strict';
// ============================================================================
// Jogo: telas (título, história, modo, personagens, mapa, resultados, opções)
// ============================================================================
const BOSSES = []; // preenchido pelos arquivos de chefões

const MENU_SONG = { name: 'menu', bpm: 132, key: 0, swing: 0.64, seed: 11, lead: 'brass', mood: 'happy',
  prog: [[0, '6'], [9, '7'], [2, 'm7'], [7, '7'], [0, '6'], [9, '7'], [2, 'm7'], [7, '7'], [5, '6'], [5, 'm6'], [0, '6'], [9, '7'], [2, 'm7'], [7, '7'], [0, '6'], [7, '7']] };
const MAP_SONG = { name: 'map', bpm: 112, key: 5, swing: 0.62, seed: 23, lead: 'clarinet', mood: 'happy',
  prog: [[0, 'maj7'], [2, 'm7'], [4, 'm7'], [5, '6'], [0, 'maj7'], [9, '7'], [2, 'm7'], [7, '7']] };
const RESULT_SONG = { name: 'res', bpm: 150, key: 7, swing: 0.6, seed: 5, lead: 'xylo', mood: 'happy', prog: [[0, '6'], [5, '6'], [0, '6'], [7, '7']] };

const Game = {
  scene: 'boot', t: 0, sceneT: 0, sel: 0, mode: 'solo', chars: ['tecla', 'clique'], players: [],
  buffer: null, mapSel: 0, fightId: null, results: null, storyPage: 0, optSel: 0, prevScene: 'title',
  init() {
    this.buffer = document.createElement('canvas'); this.buffer.width = W; this.buffer.height = H;
    Film.init(); Input.init();
    BOSSES.sort((a, b) => a.order - b.order);
    this.mapSel = Math.min(this.unlockedCount() - 1, BOSSES.length - 1);
    // modo de teste: ?boss=id&phase=n
    const q = new URLSearchParams(location.search);
    if (q.get('diff')) Save.data.difficulty = q.get('diff');
    if (q.get('boss')) {
      this.mode = q.get('coop') ? 'coop' : 'solo';
      this.chars = [q.get('char') || 'tecla', 'clique'];
      this.startFight(q.get('boss'));
      if (q.get('phase') && Arena.current) {
        const a = Arena.current, ph = +q.get('phase');
        a.state = 'fight'; a.players.forEach((p) => (p.frozen = false));
        if (ph > 0) { a.boss.phase = ph - 1; a.boss.hp = a.boss.maxHp * (a.boss.phaseAt[ph - 1] - 0.001) + 1; a.boss.damage(1, null); a.boss.trans = 1; }
      }
      if (q.get('god')) Arena.current && Arena.current.players.forEach((p) => (p.hp = 99));
    } else this.go('title');
    let last = performance.now(), acc = 0;
    const loop = (now) => {
      acc += Math.min(100, now - last); last = now;
      let steps = 0;
      while (acc >= 1000 / 60 && steps < 4) { this.step(); acc -= 1000 / 60; steps++; }
      this.render();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
    if (Save.data.settings.fullscreen && window.hwApp && window.hwApp.setFullscreen) window.hwApp.setFullscreen(true);
  },
  unlockedCount() {
    let n = 1;
    for (let i = 0; i < BOSSES.length; i++) if (Save.data.beaten[BOSSES[i].id]) n = i + 2;
    return Math.min(n, BOSSES.length);
  },
  go(scene) {
    this.scene = scene; this.sceneT = 0; this.sel = 0;
    if (scene === 'title' || scene === 'mode' || scene === 'diff' || scene === 'chars' || scene === 'options' || scene === 'controls') Music.play(MENU_SONG);
    if (scene === 'map' || scene === 'shop') Music.play(MAP_SONG);
    if (scene === 'story' || scene === 'ending') Music.play({ name: 'story', bpm: 96, key: 2, swing: 0.6, seed: 31, lead: 'organ', mood: 'minor', prog: [[0, 'm'], [0, 'm6'], [5, 'm'], [7, '7'], [0, 'm'], [8, 'maj7'], [5, 'm6'], [7, '7']] });
  },
  toMap() { FX.clear(); Arena.current = null; this.go('map'); },
  startFight(id) {
    const def = BOSSES.find((b) => b.id === id) || BOSSES[0];
    this.fightId = def.id;
    this.players = [];
    if (this.mode === 'solo') this.players.push(new Player(0, this.chars[0], { scheme: 'solo', pad: -1 }));
    else {
      this.players.push(new Player(0, this.chars[0], { scheme: 'p1', pad: 0 }));
      this.players.push(new Player(1, this.chars[1], { scheme: 'p2', pad: 1 }));
    }
    Arena.start(def, this.players);
    this.scene = 'fight'; this.sceneT = 0;
  },
  showResults(def, res, players) {
    const prev = Save.data.beaten[def.id];
    const order = ['D', 'C', 'C+', 'B-', 'B', 'B+', 'A-', 'A', 'A+', 'S'];
    const better = !prev || order.indexOf(res.grade) > order.indexOf(prev.grade);
    Save.data.beaten[def.id] = { grade: better ? res.grade : prev.grade, time: prev ? Math.min(prev.time, res.secs) : res.secs, expert: (prev && prev.expert) || res.diff === 'expert' };
    const earned = bitsReward(res.grade, res.diff, !prev); shopSave().bits += earned;
    Save.write();
    this.results = { def, res, players: players.map((p) => ({ char: p.char, hp: p.hp, stats: p.stats })), newRecord: better, bits: earned };
    Arena.current = null; FX.clear();
    this.scene = 'results'; this.sceneT = 0; Music.play(RESULT_SONG);
  },
  // ------------------------------------------------------------------ passo lógico
  step() {
    this.t++; this.sceneT++;
    Input.poll();
    Film.update();
    Iris.update();
    if (this.scene === 'fight' && Arena.current) Arena.current.update();
    else if (!Iris.busy()) this.menuUpdate();
    else FX.update();
    Input.endFrame();
  },
  menuUpdate() {
    FX.update();
    const s = this.scene;
    if (s === 'title') {
      const items = 3;
      if (Input.menu('up')) { this.sel = (this.sel + items - 1) % items; SFX.menuMove(); }
      if (Input.menu('down')) { this.sel = (this.sel + 1) % items; SFX.menuMove(); }
      if (Input.menu('ok') && this.sceneT > 20) {
        SFX.menuOk();
        if (this.sel === 0) Iris.close(() => this.go(Save.data.seenIntro ? 'mode' : 'story'));
        else if (this.sel === 1) { this.prevScene = 'title'; this.go('options'); }
        else if (this.sel === 2) { if (window.hwApp && window.hwApp.quit) window.hwApp.quit(); else window.close(); }
      }
    } else if (s === 'story' || s === 'ending') {
      if ((Input.menu('ok') || Input.menu('back')) && this.sceneT > 15) {
        SFX.menuOk(); this.storyPage++; this.sceneT = 0;
        const pages = s === 'story' ? STORY.length : ENDING.length;
        if (Input.menu('back') || this.storyPage >= pages) {
          this.storyPage = 0;
          if (s === 'story') { Save.data.seenIntro = true; Save.write(); Iris.close(() => this.go('mode')); }
          else Iris.close(() => this.go('map'));
        }
      }
    } else if (s === 'mode') {
      if (Input.menu('left') || Input.menu('right') || Input.menu('up') || Input.menu('down')) { this.sel = 1 - this.sel; SFX.menuMove(); }
      if (Input.menu('ok') && this.sceneT > 8) { SFX.menuOk(); this.mode = this.sel === 0 ? 'solo' : 'coop'; this.go('diff'); this.sel = ['facil', 'normal', 'expert'].indexOf(Save.data.difficulty || 'normal'); }
      if (Input.menu('back')) { SFX.click(); this.go('title'); }
    } else if (s === 'diff') {
      if (Input.menu('left') || Input.menu('up')) { this.sel = (this.sel + 2) % 3; SFX.menuMove(); }
      if (Input.menu('right') || Input.menu('down')) { this.sel = (this.sel + 1) % 3; SFX.menuMove(); }
      if (Input.menu('ok') && this.sceneT > 8) { SFX.menuOk(); Save.data.difficulty = ['facil', 'normal', 'expert'][this.sel]; Save.write(); this.go('chars'); this.sel = Save.data.lastChar === 'clique' ? 1 : 0; }
      if (Input.menu('back')) { SFX.click(); this.go('mode'); }
    } else if (s === 'chars') {
      if (Input.menu('left') || Input.menu('right')) { this.sel = 1 - this.sel; SFX.menuMove(); }
      if (Input.menu('ok') && this.sceneT > 8) {
        SFX.menuOk();
        const a = this.sel === 0 ? 'tecla' : 'clique';
        this.chars = [a, a === 'tecla' ? 'clique' : 'tecla'];
        Save.data.lastChar = a; Save.write();
        Iris.close(() => this.go('map'));
      }
      if (Input.menu('back')) { SFX.click(); this.go('diff'); this.sel = ['facil', 'normal', 'expert'].indexOf(Save.data.difficulty || 'normal'); }
    } else if (s === 'map') {
      const n = this.unlockedCount();
      const cols = 5;
      if (Input.menu('right')) { this.mapSel = Math.min(BOSSES.length - 1, this.mapSel + 1); SFX.menuMove(); }
      if (Input.menu('left')) { this.mapSel = Math.max(0, this.mapSel - 1); SFX.menuMove(); }
      if (Input.menu('down')) { this.mapSel = Math.min(BOSSES.length - 1, this.mapSel + cols); SFX.menuMove(); }
      if (Input.menu('up')) { this.mapSel = Math.max(0, this.mapSel - cols); SFX.menuMove(); }
      if (Input.menu('ok') && this.sceneT > 10) {
        if (this.mapSel < n) { SFX.menuOk(); const id = BOSSES[this.mapSel].id; const ic = this.mapIconPos(this.mapSel); Iris.close(() => this.startFight(id), ic.x, ic.y); }
        else { SFX.hurt(); FX.shake(4); }
      }
      if (Input.keyPressed('Tab') || Input.keyPressed('KeyO')) { this.prevScene = 'map'; this.go('options'); }
      let shopKey = Input.keyPressed('KeyL') || Input.keyPressed('KeyQ');
      for (let i = 0; i < Input.pads.length; i++) shopKey = shopKey || Input.padPressed(i, 'ex');
      if (shopKey && this.sceneT > 5) { SFX.menuOk(); Shop.open(); return; }
      if (Input.menu('back')) { SFX.click(); this.go('mode'); }
    } else if (s === 'results') {
      if (Input.menu('ok') && this.sceneT > 140) {
        SFX.menuOk();
        const last = BOSSES[BOSSES.length - 1];
        const idx = BOSSES.findIndex((b) => b.id === this.results.def.id);
        if (this.results.def.id === last.id) Iris.close(() => { this.storyPage = 0; this.go('ending'); });
        else Iris.close(() => { this.mapSel = Math.min(BOSSES.length - 1, idx + 1); this.toMap(); });
      }
    } else if (s === 'shop') Shop.update();
    else if (s === 'options') this.optionsUpdate();
    else if (s === 'controls') { if ((Input.menu('back') || Input.menu('ok')) && this.sceneT > 8) { SFX.click(); this.go('options'); this.sel = 7; } }
  },
  optionsUpdate() {
    const st = Save.data.settings;
    const items = this.optItems();
    if (Input.menu('up')) { this.sel = (this.sel + items.length - 1) % items.length; SFX.menuMove(); }
    if (Input.menu('down')) { this.sel = (this.sel + 1) % items.length; SFX.menuMove(); }
    const it = items[this.sel];
    const dl = Input.menu('left') ? -1 : Input.menu('right') ? 1 : 0;
    if ((dl || Input.menu('ok')) && it.diff && this.sceneT > 5) { const L = ['facil', 'normal', 'expert']; Save.data.difficulty = L[(L.indexOf(Save.data.difficulty || 'normal') + (dl || 1) + 3) % 3]; Save.write(); SFX.menuMove(); return; }
    if (dl && it.vol) { st[it.key] = clamp(Math.round((st[it.key] + dl * 0.1) * 10) / 10, 0, 1); Audio2.applyVolumes(); SFX.menuMove(); Save.write(); }
    if ((Input.menu('ok') || (dl && it.toggle)) && this.sceneT > 5) {
      if (it.toggle) { st[it.key] = !(st[it.key] !== false); if (it.key === 'fullscreen') toggleFullscreen(st.fullscreen); Save.write(); SFX.menuOk(); }
      else if (it.act) { SFX.menuOk(); it.act(); }
    }
    if (Input.menu('back') && this.sceneT > 5) { SFX.click(); this.go(this.prevScene); }
  },
  optItems() {
    return [
      { label: 'Dificuldade', diff: true },
      { label: 'Música', key: 'music', vol: true }, { label: 'Efeitos', key: 'sfx', vol: true },
      { label: 'Filtro de filme antigo', key: 'film', toggle: true }, { label: 'Tremor de tela', key: 'shake', toggle: true },
      { label: 'Barra de vida do chefão', key: 'bossbar', toggle: true }, { label: 'Tela cheia (F11)', key: 'fullscreen', toggle: true },
      { label: 'Ver controles', act: () => this.go('controls') },
      { label: 'Apagar progresso', act: () => { if (this.confirmErase) { const s = Save.data.settings; Save.data = Save.defaults(); Save.data.settings = s; Save.write(); this.confirmErase = false; FX.textPop(W / 2, 600, 'PROGRESSO APAGADO', PAL.red, 30); } else { this.confirmErase = true; FX.textPop(W / 2, 600, 'APERTE DE NOVO PARA CONFIRMAR', PAL.red, 26); } } },
      { label: 'Voltar', act: () => this.go(this.prevScene) },
    ];
  },
  // ------------------------------------------------------------------ desenho
  render() {
    const c = ctx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.fillStyle = '#000'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.setTransform(VIEW.scale, 0, 0, VIEW.scale, VIEW.ox, VIEW.oy);
    c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
    // tremidinha de projetor
    const jx = Save.data.settings.film && Math.random() < 0.05 ? rand(-1.5, 1.5) : 0;
    c.translate(jx, 0);
    const s = this.scene;
    if (s === 'fight' && Arena.current) Arena.current.draw();
    else if (s === 'title') this.drawTitle();
    else if (s === 'story') this.drawStory(STORY);
    else if (s === 'ending') this.drawStory(ENDING);
    else if (s === 'mode') this.drawMode();
    else if (s === 'chars') this.drawChars();
    else if (s === 'diff') this.drawDiff();
    else if (s === 'map') this.drawMap();
    else if (s === 'results') this.drawResults();
    else if (s === 'options') this.drawOptions();
    else if (s === 'controls') this.drawControls();
    else if (s === 'shop') Shop.draw();
    if (s !== 'fight') FX.draw(0);
    Film.draw();
    Iris.draw();
    c.restore();
  },
  paperBg(col) {
    ctx.fillStyle = col || PAL.paper; ctx.fillRect(0, 0, W, H);
    // raios de sol de cartaz antigo
    ctx.save(); ctx.translate(W / 2, H * 0.55); ctx.rotate(this.t * 0.002);
    for (let i = 0; i < 24; i++) { ctx.rotate(TAU / 24); if (i % 2) continue; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1400, -120); ctx.lineTo(1400, 120); ctx.closePath(); ctx.fillStyle = 'rgba(200,140,60,0.12)'; ctx.fill(); }
    ctx.restore();
  },
  drawTitle() {
    this.paperBg('#e9d5ac');
    const t = this.t;
    // palco/cortina
    ctx.fillStyle = '#8c2219'; ctx.fillRect(0, 0, W, 60);
    for (let i = 0; i < 18; i++) D.ellipse(i * 76 + 38, 60, 40, 18, '#8c2219', 0);
    ctx.fillStyle = '#6e1a13'; for (let i = 0; i < 2; i++) { ctx.beginPath(); const x = i ? W : 0, d = i ? -1 : 1; ctx.moveTo(x, 0); ctx.lineTo(x + d * 170, 0); ctx.quadraticCurveTo(x + d * 90, 380, x + d * 120, H); ctx.lineTo(x, H); ctx.fill(); }
    // logotipo
    ctx.save(); ctx.translate(W / 2, 170 + Math.sin(t * 0.04) * 4); ctx.rotate(-0.04);
    D.text('HARDWIRED', 0, 0, 132, PAL.yellow, { outline: 18, shadow: true });
    ctx.restore();
    D.text('As Aventuras de Tecla & Clique', W / 2, 265, 32, PAL.cream, { font: 'slab', outline: 7 });
    // personagens dançando
    const fake = (ch, x, ph) => {
      const p = this._demo || (this._demo = { tecla: new Player(0, 'tecla', { scheme: 'solo' }), clique: new Player(1, 'clique', { scheme: 'solo' }) });
      const pl = p[ch]; pl.t = t + ph; pl.x = x; pl.y = 560; pl.onGround = true; pl.vx = 0; pl.facing = ch === 'tecla' ? 1 : -1;
      pl.sy = 1 + Math.sin((t + ph) * 0.15) * 0.06; pl.sx = 1 - Math.sin((t + ph) * 0.15) * 0.05; pl.aim = { x: pl.facing, y: 0 };
      pl.mouthT = 10; pl.invuln = 0; pl.dead = false;
      ctx.save(); ctx.translate(x, 560); ctx.scale(1.9, 1.9); ctx.translate(-x, -560); pl.draw(); ctx.restore();
    };
    fake('tecla', 300, 0); fake('clique', W - 300, 20);
    const items = ['JOGAR', 'OPÇÕES', 'SAIR'];
    items.forEach((o, i) => {
      const on = this.sel === i;
      const y = 400 + i * 66;
      if (on) { ctx.save(); ctx.translate(W / 2, y); ctx.rotate(Math.sin(t * 0.1) * 0.03); D.rrect(-170, -30, 340, 60, 14, PAL.red, 5); ctx.restore(); }
      D.text(o, W / 2, y + 3, on ? 48 : 38, on ? PAL.cream : PAL.ink, { outline: on ? 7 : 0 });
    });
    D.text('Setas/WASD + Enter  •  F11 tela cheia', W / 2, H - 26, 20, PAL.ink, { font: 'slab', outline: 0 });
  },
  drawStory(pages) {
    const page = pages[this.storyPage] || pages[pages.length - 1];
    ctx.fillStyle = '#1b1410'; ctx.fillRect(0, 0, W, H);
    // moldura de cartela de cinema mudo
    const k = Math.min(1, this.sceneT / 20);
    ctx.save(); ctx.globalAlpha = k;
    D.rrect(110, 70, W - 220, H - 140, 20, '#2a1f17', 6);
    ctx.strokeStyle = PAL.paper; ctx.lineWidth = 3; ctx.strokeRect(140, 100, W - 280, H - 200);
    for (const [x, y] of [[140, 100], [W - 140, 100], [140, H - 100], [W - 140, H - 100]]) D.star(x, y, 14, PAL.paper, 0);
    if (page.draw) { ctx.save(); page.draw(this.sceneT, this); ctx.restore(); }
    const lines = page.text.split('\n');
    lines.forEach((l, i) => D.text(l, W / 2, (page.draw ? 470 : 300) + i * 56 - (lines.length - 1) * 10, 40, PAL.paper, { font: 'slab', outline: 0 }));
    if (this.sceneT > 30) D.text('Enter ▶   (Esc pula)', W - 200, H - 120, 18, PAL.grey, { font: 'slab', outline: 0 });
    ctx.restore();
  },
  drawMode() {
    this.paperBg();
    D.text('QUANTOS VÃO JOGAR?', W / 2, 120, 64, PAL.red, { outline: 10 });
    const opts = [['SOLO', '1 jogador'], ['COOPERATIVO', '2 jogadores no mesmo PC']];
    opts.forEach((o, i) => {
      const on = this.sel === i, x = W / 2 + (i ? 230 : -230), y = 380;
      ctx.save(); ctx.translate(x, y); if (on) ctx.rotate(Math.sin(this.t * 0.08) * 0.03);
      D.rrect(-200, -150, 400, 300, 22, on ? PAL.cream : PAL.lightgrey, on ? 7 : 4);
      D.text(o[0], 0, -90, on ? 52 : 44, on ? PAL.red : PAL.ink, { outline: on ? 7 : 0 });
      D.text(o[1], 0, 110, 22, PAL.ink, { font: 'slab', outline: 0 });
      // ícones
      if (i === 0) { D.circle(0, 10, 50, PAL.red, 5); D.text('1', 0, 14, 70, PAL.cream, { outline: 7 }); }
      else { D.circle(-45, 10, 45, PAL.red, 5); D.circle(45, 10, 45, PAL.blue, 5); D.text('1', -45, 14, 56, PAL.cream, { outline: 6 }); D.text('2', 45, 14, 56, PAL.cream, { outline: 6 }); }
      ctx.restore();
    });
    D.text('No cooperativo: J1 usa WASD + Espaço/F/G/R/Shift  •  J2 usa Setas + / . , M  (ou controles)', W / 2, H - 70, 20, PAL.ink, { font: 'slab', outline: 0 });
  },
  drawDiff() {
    this.paperBg();
    D.text('ESCOLHA A DIFICULDADE', W / 2, 95, 60, PAL.red, { outline: 10 });
    ['facil', 'normal', 'expert'].forEach((k, i) => {
      const d = DIFFS[k], on = this.sel === i, x = W / 2 + (i - 1) * 400, y = 380;
      ctx.save(); ctx.translate(x, y); if (on) { ctx.rotate(Math.sin(this.t * 0.08) * 0.03); ctx.scale(1.05, 1.05); }
      D.rrect(-180, -200, 360, 400, 22, on ? PAL.cream : PAL.lightgrey, on ? 7 : 4);
      D.text(d.name, 0, -145, on ? 56 : 46, on ? d.col : PAL.ink, { outline: on ? 8 : 0 });
      // ícone: corações de vida
      for (let h = 0; h < d.php; h++) { ctx.save(); ctx.translate((h - (d.php - 1) / 2) * 48, -60); ctx.beginPath(); ctx.moveTo(0, 14); ctx.bezierCurveTo(-26, -6, -14, -24, 0, -11); ctx.bezierCurveTo(14, -24, 26, -6, 0, 14); D.fs(PAL.red, 4); ctx.restore(); }
      d.desc.forEach((l, j) => D.text(l, 0, 20 + j * 40, 21, PAL.ink, { font: 'slab', outline: 0 }));
      if (k === 'facil') D.text('(nota máxima: B+)', 0, 150, 18, PAL.grey, { font: 'slab', outline: 0 });
      if (k === 'normal') D.text('(recomendado)', 0, 150, 18, PAL.grey, { font: 'slab', outline: 0 });
      ctx.restore();
    });
    D.text('Dá pra trocar depois em Opções', W / 2, H - 40, 22, PAL.ink, { font: 'slab', outline: 0 });
  },
  drawChars() {
    this.paperBg();
    D.text(this.mode === 'solo' ? 'ESCOLHA SEU HERÓI' : 'JOGADOR 1 ESCOLHE', W / 2, 90, 60, PAL.red, { outline: 10 });
    const p = this._demo || (this._demo = { tecla: new Player(0, 'tecla', { scheme: 'solo' }), clique: new Player(1, 'clique', { scheme: 'solo' }) });
    ['tecla', 'clique'].forEach((ch, i) => {
      const on = this.sel === i, x = W / 2 + (i ? 260 : -260), y = 400;
      ctx.save(); ctx.translate(x, y); if (on) ctx.rotate(Math.sin(this.t * 0.08) * 0.025);
      D.rrect(-220, -230, 440, 470, 24, on ? PAL.cream : PAL.lightgrey, on ? 7 : 4);
      D.text(CHARS[ch].full, 0, -185, on ? 58 : 48, on ? CHARS[ch].color : PAL.ink, { outline: on ? 8 : 0 });
      ctx.restore();
      const pl = p[ch]; pl.t = this.t; pl.x = x; pl.y = y + 40; pl.onGround = true; pl.vx = 0; pl.facing = 1; pl.aim = { x: 1, y: 0 };
      pl.fireCd = on && this.t % 30 < 8 ? 4 : 0; pl.mouthT = on ? 5 : 0; pl.sx = pl.sy = 1; pl.invuln = 0;
      ctx.save(); ctx.translate(x, y + 40); ctx.scale(2.2, 2.2); ctx.translate(-x, -(y + 40)); pl.draw(); ctx.restore();
      const C = CHARS[ch];
      D.text('Tiro: ' + C.shotName, x, y + 90, 24, PAL.ink, { font: 'slab', outline: 0 });
      const words = C.desc.split('. ');
      words.forEach((w, k) => D.text(w.replace(/\.$/, '') + '.', x, y + 126 + k * 28, 17, PAL.ink, { font: 'slab', outline: 0 }));
    });
    if (this.mode === 'coop') D.text('O Jogador 2 fica com o outro personagem', W / 2, H - 40, 22, PAL.ink, { font: 'slab', outline: 0 });
  },
  mapIconPos(i) {
    const col = i % 5, row = Math.floor(i / 5);
    return { x: 190 + col * 225, y: 230 + row * 230 };
  },
  drawMap() {
    const t = this.t;
    // papel de parede: colinas de desenho + céu
    ctx.fillStyle = '#9cc3c0'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, 560); for (let i = 0; i < 20; i++) { ctx.rotate(TAU / 20); if (i % 2) continue; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1400, -110); ctx.lineTo(1400, 110); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,230,0.13)'; ctx.fill(); } ctx.restore();
    D.circle(W / 2, 560, 120, PAL.yellow, 5);
    ctx.beginPath(); ctx.moveTo(0, 560); ctx.quadraticCurveTo(300, 430, 640, 540); ctx.quadraticCurveTo(980, 440, 1280, 560); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); D.fs(PAL.green, 5);
    ctx.beginPath(); ctx.moveTo(0, 620); ctx.quadraticCurveTo(400, 540, 800, 630); ctx.quadraticCurveTo(1050, 580, 1280, 620); ctx.lineTo(1280, 720); ctx.lineTo(0, 720); ctx.closePath(); D.fs(PAL.darkgreen, 5);
    // ícones dos chefões
    const n = this.unlockedCount();
    BOSSES.forEach((b, i) => {
      const { x, y } = this.mapIconPos(i);
      const on = this.mapSel === i, locked = i >= n;
      ctx.save(); ctx.translate(x, y);
      const bob = on ? Math.sin(t * 0.12) * 5 : 0;
      ctx.translate(0, bob);
      if (on) D.rrect(-80, -80, 160, 175, 14, 'rgba(40,80,150,0.35)', 0);
      if (on) { ctx.save(); ctx.setLineDash([8, 6]); ctx.lineDashOffset = -t * 0.5; D.rrect(-80, -80, 160, 175, 14, null, 3); ctx.restore(); }
      ctx.save(); if (locked) ctx.globalAlpha = 0.45;
      b.icon(0, -10, on ? 1.12 : 1, t);
      ctx.restore();
      if (locked) { D.rrect(-18, -16, 36, 30, 5, PAL.grey, 4); ctx.beginPath(); ctx.arc(0, -16, 12, Math.PI, 0); ctx.lineWidth = 6; ctx.strokeStyle = PAL.ink; ctx.stroke(); }
      const label = b.short || b.name;
      D.rrect(-78, 56, 156, 30, 6, on ? PAL.navy : 'rgba(27,20,16,0.55)', 0);
      D.text(label, 0, 72, label.length > 13 ? 16 : 19, PAL.cream, { outline: 0, font: 'slab' });
      const bt = Save.data.beaten[b.id];
      if (bt) { ctx.save(); ctx.translate(58, -60); ctx.rotate(0.2); D.circle(0, 0, 24, PAL.red, 4); D.text(bt.grade, 0, 2, 22, PAL.cream, { outline: 4 }); ctx.restore(); if (bt.expert) D.star(-58, -60, 18, PAL.yellow, 0.2); }
      ctx.restore();
    });
    // barra de tarefas
    ctx.fillStyle = PAL.lightgrey; ctx.fillRect(0, H - 46, W, 46); D.line(0, H - 46, W, H - 46, 5);
    D.rrect(8, H - 40, 130, 34, 6, PAL.cream, 4); D.text('INICIAR', 73, H - 22, 20, PAL.ink, { outline: 0 });
    { const pulse = Math.sin(t * 0.12) * 0.04; ctx.save(); ctx.translate(232, H - 23); ctx.scale(1 + pulse, 1 + pulse); D.rrect(-84, -17, 168, 34, 6, PAL.yellow, 4); D.text('◆ ' + shopSave().bits + '  LOJA (L)', 0, 1, 18, PAL.ink, { outline: 0 }); ctx.restore(); }
    const beaten = Object.keys(Save.data.beaten).length;
    D.text('Programas limpos: ' + beaten + '/' + BOSSES.length + '   •   ' + (DIFFS[Save.data.difficulty] || DIFFS.normal).name, 545, H - 22, 18, PAL.ink, { font: 'slab', outline: 0 });
    if (Save.data.bitsGift) { if (this.sceneT > 400) { Save.data.bitsGift = 0; Save.write(); } else { D.rrect(W / 2 - 400, 590, 800, 56, 12, PAL.yellow, 5); D.text('NOVIDADE! Presente da atualização: ◆ ' + Save.data.bitsGift + ' bits — aperte L para a loja', W / 2, 619, 20, PAL.ink, { font: 'slab', outline: 0 }); } }
    const d = new Date(); D.rrect(W - 120, H - 40, 110, 34, 6, PAL.cream, 3);
    D.text(String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'), W - 65, H - 22, 20, PAL.ink, { outline: 0 });
    // painel do selecionado
    const b = BOSSES[this.mapSel];
    D.rrect(W / 2 - 330, 14, 660, 70, 14, PAL.paper, 5);
    const locked = this.mapSel >= n;
    D.text(locked ? '??? (BLOQUEADO)' : b.name, W / 2, 40, 34, locked ? PAL.grey : PAL.red, { outline: locked ? 0 : 6 });
    D.text(locked ? 'Derrote o chefão anterior primeiro' : b.area + ' — ' + b.title, W / 2, 70, 18, PAL.ink, { font: 'slab', outline: 0 });
    D.text('Enter: lutar  •  L: loja  •  Tab: opções', W - 292, H - 22, 16, PAL.ink, { font: 'slab', outline: 0 });
  },
  drawResults() {
    const r = this.results, res = r.res, t = this.sceneT;
    this.paperBg('#d9c49a');
    D.text('RESULTADOS', W / 2, 80, 72, PAL.red, { outline: 11 });
    D.rrect(170, 140, 600, 460, 20, PAL.cream, 6);
    const rows = [
      ['Tempo', Math.floor(res.secs / 60) + ':' + String(Math.floor(res.secs % 60)).padStart(2, '0') + '  (meta ' + Math.floor(res.par / 60) + ':' + String(res.par % 60).padStart(2, '0') + ')'],
      ['Vida restante', (Math.round(res.hpLeft * 10) / 10) + ' / ' + (res.maxHp || 3)],
      ['Parries', Math.min(res.parries, 3) + ' / 3'],
      ['Cartas usadas', Math.min(res.cards, 6) + ' / 6'],
      ['Pontuação', res.score + ' / 100'],
    ];
    rows.forEach((row, i) => {
      if (t < 20 + i * 18) return;
      D.text(row[0], 210, 210 + i * 70, 32, PAL.ink, { align: 'left', outline: 0, font: 'slab' });
      D.text(row[1], 740, 210 + i * 70, 30, PAL.navy, { align: 'right', outline: 0 });
      D.line(210, 240 + i * 70, 740, 240 + i * 70, 2, PAL.lightgrey);
      if (t === 20 + i * 18) SFX.tick();
    });
    if (t > 120) {
      const k = Math.min(1, (t - 120) / 12);
      ctx.save(); ctx.translate(1000, 340); ctx.rotate(-0.15); ctx.scale(3 - 2 * easeOut(k), 3 - 2 * easeOut(k)); ctx.globalAlpha = k;
      D.circle(0, 0, 130, PAL.red, 8);
      ctx.strokeStyle = PAL.cream; ctx.lineWidth = 5; ctx.beginPath(); ctx.arc(0, 0, 110, 0, TAU); ctx.stroke();
      D.text('NOTA', 0, -60, 32, PAL.cream, { outline: 5 });
      D.text(res.grade, 0, 20, 120, PAL.cream, { outline: 10 });
      ctx.restore();
      if (t === 121) { SFX.thud(); FX.shake(8); }
      if (r.newRecord && t > 140) D.text('NOVO RECORDE!', 1000, 520, 34, PAL.yellow, { outline: 7, rot: -0.08 });
      if (t > 150) { D.text('+' + r.bits + ' bits  ◆', 1000, 575, 34, PAL.navy, { outline: 6 }); if (t === 151) SFX.card(); }
    }
    D.text(r.def.name + ' foi limpo do sistema!  (' + (DIFFS[res.diff] || DIFFS.normal).name + ')', W / 2, 650, 28, PAL.ink, { font: 'slab', outline: 0 });
    if (t > 140) D.text('Enter ▶', W - 120, H - 40, 26, PAL.ink, { outline: 0 });
  },
  drawOptions() {
    this.paperBg();
    D.text('OPÇÕES', W / 2, 80, 70, PAL.red, { outline: 10 });
    const st = Save.data.settings;
    this.optItems().forEach((it, i) => {
      const on = this.sel === i, y = 160 + i * 56;
      if (on) D.rrect(W / 2 - 360, y - 24, 720, 48, 10, PAL.cream, 4);
      D.text(it.label, W / 2 - 330, y + 2, on ? 32 : 28, on ? PAL.red : PAL.ink, { align: 'left', outline: 0, font: 'slab' });
      let v = '';
      if (it.vol) { for (let k = 0; k < 10; k++) D.rrect(W / 2 + 120 + k * 22, y - 12, 16, 24, 3, k < Math.round(st[it.key] * 10) ? PAL.red : PAL.lightgrey, 2); }
      else if (it.toggle) v = st[it.key] !== false ? 'LIGADO' : 'DESLIGADO';
      if (it.diff) { const d = DIFFS[Save.data.difficulty || 'normal']; D.text('◀ ' + d.name + ' ▶', W / 2 + 330, y + 2, 28, d.col, { align: 'right', outline: 4 }); }
      if (v) D.text(v, W / 2 + 330, y + 2, 28, st[it.key] !== false ? PAL.green : PAL.grey, { align: 'right', outline: 4 });
    });
    D.text('Setas mudam  •  Enter confirma  •  Esc volta', W / 2, H - 30, 20, PAL.ink, { font: 'slab', outline: 0 });
  },
  drawControls() {
    this.paperBg();
    D.text('CONTROLES', W / 2, 70, 64, PAL.red, { outline: 10 });
    const cols = [
      ['SOLO', ['Mover: WASD ou Setas', 'Pular: Espaço, Z ou K', 'Atirar: F, X ou J (segure)', 'Dash: G, C ou L', 'EX / Super: R, V ou I', 'Travar mira: Shift esq. ou U', 'Trocar arma: Q ou E', 'Parry: pule e pule de novo no ROSA!']],
      ['JOGADOR 1 (coop)', ['Mover: WASD', 'Pular: Espaço', 'Atirar: F', 'Dash: G', 'EX / Super: R', 'Travar mira: Shift esq.', 'Trocar arma: Q']],
      ['JOGADOR 2 (coop)', ['Mover: Setas', 'Pular: / ou Num0', 'Atirar: . ou Num1', 'Dash: , ou Num2', 'EX / Super: M ou Num3', 'Travar mira: Shift dir.', 'Trocar arma: N ou Num4']],
    ];
    cols.forEach((c, i) => {
      const x = 230 + i * 410;
      D.rrect(x - 190, 120, 380, 470, 16, PAL.cream, 5);
      D.text(c[0], x, 160, 30, PAL.navy, { outline: 0 });
      c[1].forEach((l, k) => D.text(l, x, 215 + k * 44, 21, PAL.ink, { font: 'slab', outline: 0 }));
    });
    D.text('Controle (Xbox): A pula • X/RT atira • B/RB dash • Y EX • LB trava • Select troca arma • Start pausa', W / 2, 625, 21, PAL.ink, { font: 'slab', outline: 0 });
    D.text('Agachar: segure baixo  •  Descer da plataforma: baixo + pular  •  Pausa: Esc', W / 2, 665, 21, PAL.ink, { font: 'slab', outline: 0 });
  },
};

// ---------------------------------------------------------------- história
const STORY = [
  { text: 'Era uma vez, dentro de um computador\nmuito, muito antigo...', draw: (t) => drawPC(W / 2, 290, 1.4, t, false) },
  { text: 'TECLA e CLIQUE viviam felizes,\ndigitando e clicando o dia inteiro.', draw: (t) => storyChars(t, 'happy') },
  { text: 'Até que um VÍRUS terrível\nescapou de um disquete misterioso!', draw: (t) => drawPC(W / 2, 290, 1.4, t, true) },
  { text: 'Ele corrompeu todos os programas\ne os transformou em monstros!', draw: (t) => storyChars(t, 'scared') },
  { text: 'Agora cabe aos dois heróis limpar o sistema,\nprograma por programa!', draw: (t) => storyChars(t, 'brave') },
];
const ENDING = [
  { text: 'O VÍRUS foi apagado de uma vez por todas!', draw: (t) => storyChars(t, 'happy') },
  { text: 'Os programas voltaram ao normal\ne o computador ligou como novo.', draw: (t) => drawPC(W / 2, 290, 1.4, t, false) },
  { text: 'FIM\n\nCriado por Ítalo — obrigado por jogar!', draw: null },
];
function drawPC(x, y, s, t, evil) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  D.rrect(-120, -100, 240, 170, 14, PAL.cream, 5);
  D.rrect(-100, -82, 200, 130, 8, evil ? '#3c7a3a' : '#9cc3c0', 4);
  if (evil) { for (let i = 0; i < 6; i++) D.text(Math.random() < 0.5 ? '0' : '1', -80 + i * 32, -20 + Math.sin(t * 0.2 + i) * 20, 24, '#bff0a0', { outline: 0 }); D.pieEye(-30, -20, 14, 18, 0, 0, 0, -1); D.pieEye(30, -20, 14, 18, 0, 0, 0, 1); D.mouth(0, 20, 60, 0.6, 0.8, true); }
  else { D.pieEye(-30, -24, 12, 15, 0, 0, (t % 120) > 112 ? 1 : 0); D.pieEye(30, -24, 12, 15, 0, 0, (t % 120) > 112 ? 1 : 0); D.mouth(0, 14, 50, 0.3, 0.9, true); }
  D.rrect(-40, 70, 80, 30, 4, PAL.lightgrey, 4); D.rrect(-80, 100, 160, 16, 6, PAL.lightgrey, 4);
  ctx.restore();
}
function storyChars(t, mood) {
  const p = Game._demo || (Game._demo = { tecla: new Player(0, 'tecla', { scheme: 'solo' }), clique: new Player(1, 'clique', { scheme: 'solo' }) });
  [['tecla', W / 2 - 150, 1], ['clique', W / 2 + 150, -1]].forEach(([ch, x, f]) => {
    const pl = p[ch]; pl.t = t; pl.x = x; pl.y = 400; pl.onGround = true; pl.facing = f; pl.aim = { x: f, y: 0 }; pl.invuln = 0;
    pl.vx = 0; pl.sx = 1; pl.sy = 1 + (mood === 'happy' ? Math.abs(Math.sin(t * 0.15)) * 0.1 : 0);
    pl.hurtFlash = mood === 'scared' ? 5 : 0; pl.fireCd = mood === 'brave' && t % 24 < 6 ? 3 : 0; pl.mouthT = mood !== 'scared' ? 5 : 0;
    ctx.save(); ctx.translate(x, 400); ctx.scale(2.4, 2.4); ctx.translate(-x, -400);
    if (mood === 'scared') ctx.translate(Math.sin(t * 1.3) * 1.2, 0);
    pl.draw(); ctx.restore();
  });
}

window.addEventListener('load', () => {
  const go = () => Game.init();
  if (document.fonts && document.fonts.load) Promise.all([document.fonts.load('40px Toon'), document.fonts.load('40px Slab')]).then(go, go);
  else go();
});

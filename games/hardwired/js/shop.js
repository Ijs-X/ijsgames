'use strict';
// ============================================================================
// ATUALIZAÇÃO 1.1 — Bits (moedas), Loja da Lixeira, armas extras e amuletos
// ============================================================================
const WEAPONS = {
  espalha: {
    name: 'ESPALHA-SPAM', price: 15, rate: 10, icon: '✉',
    desc: ['Solta 3 e-mails em leque.', 'Fortíssimo de perto, fraco de longe.'],
  },
  missil: {
    name: 'MÍSSIL ANTIVÍRUS', price: 20, rate: 9, icon: '➶',
    desc: ['Mísseis que perseguem o chefão.', 'Mais fracos, mas quase nunca erram.'],
  },
  usb: {
    name: 'RAIO USB', price: 25, rate: 11, icon: '⚡',
    desc: ['Raio rápido que atravessa tudo.', 'Acerta várias partes de uma vez.'],
  },
};
const CHARMS = {
  bateria: { name: 'BATERIA EXTRA', price: 12, icon: '+', desc: ['+1 ponto de vida em toda luta.', 'Ótimo pra quem está aprendendo.'] },
  cafe: { name: 'CAFÉ EXPRESSO', price: 10, icon: '☕', desc: ['Corre 15% mais rápido', 'e o dash recarrega antes.'] },
  turbo: { name: 'TURBO DE CARTA', price: 15, icon: '»', desc: ['As cartas de EX enchem', '40% mais rápido.'] },
  parry: { name: 'PARRY ASSISTIDO', price: 14, icon: '♥', desc: ['Área do parry maior', 'e janela de tempo mais longa.'] },
  fantasma: { name: 'MODO FANTASMA', price: 18, icon: '☁', desc: ['Você fica invencível', 'durante o dash.'] },
};

// ---- salvamento (compatível com saves antigos)
function shopSave() {
  const s = Save.data;
  if (s.bits == null) {
    // presente da atualização: bits pelos chefões que você já derrotou
    s.bits = Object.keys(s.beaten || {}).length * 8;
    s.bitsGift = s.bits;
  }
  if (!s.owned) s.owned = [];
  if (!s.loadout) s.loadout = { weapon: null, charm: null };
  return s;
}
shopSave(); Save.write();

const Loadout = {
  weapon() { const s = shopSave(); return s.loadout.weapon && s.owned.includes(s.loadout.weapon) ? s.loadout.weapon : null; },
  charm() { const s = shopSave(); return s.loadout.charm && s.owned.includes(s.loadout.charm) ? s.loadout.charm : null; },
  has(c) { return this.charm() === c; },
};

// bits ganhos ao vencer um chefão
function bitsReward(grade, diff, firstClear) {
  const base = { S: 14, 'A+': 11, A: 10, 'A-': 9, 'B+': 8, B: 7, 'B-': 6, 'C+': 5, C: 4, D: 3 }[grade] || 3;
  let v = base + (firstClear ? 10 : 0);
  if (diff === 'expert') v = Math.round(v * 1.5);
  return v;
}

// ---- tela da loja
const Shop = {
  col: 0, row: 0, msg: null, msgT: 0, talkT: 0,
  lists() { return [Object.keys(WEAPONS), Object.keys(CHARMS)]; },
  item(col, key) { return col === 0 ? WEAPONS[key] : CHARMS[key]; },
  say(str) { this.msg = str; this.msgT = 150; this.talkT = 40; },
  open() { this.col = 0; this.row = 0; this.say('Pode olhar à vontade... mas não mexe no meu lixo!'); Game.go('shop'); },
  update() {
    const s = shopSave();
    const L = this.lists();
    if (this.msgT > 0) this.msgT--; if (this.talkT > 0) this.talkT--;
    if (Input.menu('left') || Input.menu('right')) { this.col = 1 - this.col; this.row = Math.min(this.row, L[this.col].length - 1); SFX.menuMove(); }
    if (Input.menu('up')) { this.row = (this.row + L[this.col].length - 1) % L[this.col].length; SFX.menuMove(); }
    if (Input.menu('down')) { this.row = (this.row + 1) % L[this.col].length; SFX.menuMove(); }
    if (Input.menu('ok') && Game.sceneT > 10) {
      const key = L[this.col][this.row], it = this.item(this.col, key), slot = this.col === 0 ? 'weapon' : 'charm';
      if (!s.owned.includes(key)) {
        if (s.bits >= it.price) {
          s.bits -= it.price; s.owned.push(key); s.loadout[slot] = key; Save.write();
          SFX.card(); FX.burst(W / 2, H / 2, 16, { type: 'star', col: PAL.yellow, min: 3, max: 8 });
          this.say(choose(['Negócio fechado! Já está equipado.', 'Ótima escolha! Sem devolução, hein!', 'Isso aí! Mais um cliente satisfeito.']));
        } else { SFX.hurt(); FX.shake(4); this.say('Faltam ' + (it.price - s.bits) + ' bits. Volte quando tiver mais!'); }
      } else {
        s.loadout[slot] = s.loadout[slot] === key ? null : key; Save.write(); SFX.menuOk();
        this.say(s.loadout[slot] ? (this.col === 0 ? 'Troque de arma na luta com Q!' : 'Amuleto equipado.') : 'Desequipado.');
      }
    }
    if (Input.menu('back') && Game.sceneT > 5) { SFX.click(); Game.go('map'); }
  },
  draw() {
    const s = shopSave(), t = Game.t, L = this.lists();
    // fundo: "pasta" da loja
    ctx.fillStyle = '#5b4a7a'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(250, 500); for (let i = 0; i < 18; i++) { ctx.rotate(TAU / 18); if (i % 2) continue; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(1500, -130); ctx.lineTo(1500, 130); ctx.closePath(); ctx.fillStyle = 'rgba(255,230,180,0.08)'; ctx.fill(); } ctx.restore();
    // balcão
    D.rrect(30, 560, 440, 140, 12, PAL.brown, 5); D.rrect(30, 560, 440, 26, 8, PAL.tan, 5);
    // lojista: a Lixeira (agora amiga)
    const lix = BOSSES.find((b) => b.id === 'lixeira');
    ctx.save(); ctx.translate(250, 420 + Math.sin(t * 0.08) * 4 - (this.talkT > 0 ? Math.abs(Math.sin(t * 0.5)) * 6 : 0));
    if (lix && lix.icon) lix.icon(0, 0, 2.3, t); ctx.restore();
    // balão de fala
    if (this.msg && this.msgT > 0) {
      D.rrect(40, 120, 420, 110, 18, PAL.cream, 5);
      ctx.beginPath(); ctx.moveTo(220, 228); ctx.lineTo(250, 275); ctx.lineTo(270, 228); ctx.closePath(); D.fs(PAL.cream, 5); ctx.fillStyle = PAL.cream; ctx.fillRect(222, 222, 46, 9);
      const words = this.msg.split(' '); const lines = ['']; for (const w of words) { if ((lines[lines.length - 1] + ' ' + w).length > 28) lines.push(w); else lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + w; }
      lines.forEach((ln, i) => D.text(ln, 250, 155 + i * 30 - (lines.length - 1) * 8, 22, PAL.ink, { font: 'slab', outline: 0 }));
    }
    D.text('LOJA DA LIXEIRA', 250, 60, 46, PAL.yellow, { outline: 8, rot: -0.04 });
    // carteira
    D.rrect(W - 270, 18, 250, 56, 12, PAL.cream, 5);
    D.text('◆ ' + s.bits + ' bits', W - 145, 47, 30, PAL.navy, { outline: 0 });
    // colunas
    const titles = ['ARMAS (2º tiro)', 'AMULETOS (1 por vez)'];
    [0, 1].forEach((c) => {
      const x0 = 510 + c * 380, y0 = 100;
      D.text(titles[c], x0 + 175, y0, 28, PAL.cream, { outline: 6 });
      L[c].forEach((key, i) => {
        const it = this.item(c, key), on = this.col === c && this.row === i;
        const owned = s.owned.includes(key), eq = s.loadout[c === 0 ? 'weapon' : 'charm'] === key;
        const y = y0 + 34 + i * 92;
        ctx.save(); if (on) { ctx.translate(x0 + 175, y + 40); ctx.rotate(Math.sin(t * 0.1) * 0.015); ctx.translate(-(x0 + 175), -(y + 40)); }
        D.rrect(x0, y, 350, 80, 12, eq ? '#cfe6b8' : on ? PAL.cream : PAL.paper, on ? 6 : 4);
        D.circle(x0 + 40, y + 40, 26, c === 0 ? PAL.red : PAL.purple, 4);
        D.text(it.icon, x0 + 40, y + 42, 26, PAL.cream, { outline: 0 });
        D.text(it.name, x0 + 80, y + 28, 22, PAL.ink, { align: 'left', outline: 0 });
        const tag = eq ? 'EQUIPADO' : owned ? 'COMPRADO' : '◆ ' + it.price;
        D.text(tag, x0 + 80, y + 58, 20, eq ? PAL.darkgreen : owned ? PAL.navy : (s.bits >= it.price ? PAL.red : PAL.grey), { align: 'left', outline: 0, font: 'slab' });
        ctx.restore();
      });
    });
    // descrição do selecionado
    const key = L[this.col][this.row], it = this.item(this.col, key);
    D.rrect(510, 590, 730, 82, 12, PAL.cream, 5);
    it.desc.forEach((ln, i) => D.text(ln, 875, 616 + i * 30, 22, PAL.ink, { font: 'slab', outline: 0 }));
    D.text('Setas: escolher  •  Enter: comprar / equipar  •  Esc: voltar ao mapa', W / 2 + 230, H - 18, 17, PAL.cream, { font: 'slab', outline: 3 });
  },
};

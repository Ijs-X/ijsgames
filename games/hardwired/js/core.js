'use strict';
// ============================================================================
// HARDWIRED — núcleo: tela, utilidades, entrada (teclado + controle), salvamento
// ============================================================================
const W = 1280, H = 720;
const FLOOR = 628; // altura do chão das arenas
const canvas = document.getElementById('game');
let ctx = canvas.getContext('2d');
let VIEW = { scale: 1, ox: 0, oy: 0 };

function resize() {
  const ww = window.innerWidth, wh = window.innerHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(ww * dpr);
  canvas.height = Math.round(wh * dpr);
  canvas.style.width = ww + 'px';
  canvas.style.height = wh + 'px';
  const s = Math.min(canvas.width / W, canvas.height / H);
  VIEW.scale = s;
  VIEW.ox = (canvas.width - W * s) / 2;
  VIEW.oy = (canvas.height - H * s) / 2;
}
window.addEventListener('resize', resize);
resize();

// ---------------------------------------------------------------- utilidades
const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randi = (a, b) => Math.floor(rand(a, b + 1));
const choose = (arr) => arr[Math.floor(Math.random() * arr.length)];
const sign = (v) => (v < 0 ? -1 : v > 0 ? 1 : 0);
const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);
const angTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const easeOut = (t) => 1 - (1 - t) * (1 - t);
const easeIn = (t) => t * t;
const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const easeBack = (t) => { const c = 1.9; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const wave = (t, spd, amp) => Math.sin(t * spd) * amp;
function rectHit(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}
function circleRect(cx, cy, r, b) {
  const nx = clamp(cx, b.x, b.x + b.w), ny = clamp(cy, b.y, b.y + b.h);
  return (cx - nx) * (cx - nx) + (cy - ny) * (cy - ny) < r * r;
}
// gerador pseudoaleatório com semente (músicas e cenários repetíveis)
function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

// ---------------------------------------------------------------- salvamento
const SAVE_KEY = 'hardwired_save_v1';
const Save = {
  data: null,
  defaults() {
    return {
      beaten: {}, // id -> {grade, time, best}
      settings: { music: 0.7, sfx: 0.8, film: true, shake: true, fullscreen: true },
      seenIntro: false,
      lastChar: 'tecla',
    };
  },
  load() {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      this.data = raw ? Object.assign(this.defaults(), JSON.parse(raw)) : this.defaults();
      this.data.settings = Object.assign(this.defaults().settings, this.data.settings || {});
    } catch (e) { this.data = this.defaults(); }
  },
  write() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.data)); } catch (e) {}
  },
};
Save.load();

// ---------------------------------------------------------------- entrada
// Esquemas de teclas. No modo solo o jogador aceita TODOS os esquemas.
const KEYMAPS = {
  p1: {
    left: ['KeyA'], right: ['KeyD'], up: ['KeyW'], down: ['KeyS'],
    jump: ['Space'], shoot: ['KeyF'], dash: ['KeyG'], ex: ['KeyR'], lock: ['ShiftLeft'], swap: ['KeyQ'],
  },
  p2: {
    left: ['ArrowLeft'], right: ['ArrowRight'], up: ['ArrowUp'], down: ['ArrowDown'],
    jump: ['Slash', 'Numpad0', 'IntlRo'], shoot: ['Period', 'Numpad1'], dash: ['Comma', 'Numpad2'],
    ex: ['KeyM', 'Numpad3'], lock: ['ShiftRight', 'NumpadEnter'], swap: ['KeyN', 'Numpad4'],
  },
  solo: {
    left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'],
    jump: ['Space', 'KeyZ', 'KeyK'], shoot: ['KeyF', 'KeyX', 'KeyJ'], dash: ['KeyG', 'KeyC', 'KeyL', 'ShiftRight'],
    ex: ['KeyR', 'KeyV', 'KeyI'], lock: ['ShiftLeft', 'KeyU'], swap: ['KeyQ', 'KeyE'],
  },
};
const ACTIONS = ['left', 'right', 'up', 'down', 'jump', 'shoot', 'dash', 'ex', 'lock', 'swap'];
const MENU_KEYS = {
  up: ['ArrowUp', 'KeyW'], down: ['ArrowDown', 'KeyS'], left: ['ArrowLeft', 'KeyA'], right: ['ArrowRight', 'KeyD'],
  ok: ['Enter', 'Space', 'KeyZ', 'KeyJ', 'NumpadEnter'], back: ['Escape', 'Backspace', 'KeyX'],
};

const Input = {
  keys: new Set(),
  prevKeys: new Set(),
  tapped: new Set(), // teclas apertadas desde o último quadro (pega toques rapidíssimos)
  pads: [], prevPads: [],
  anyPressedThisFrame: false,
  init() {
    window.addEventListener('keydown', (e) => {
      if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Slash', 'Tab'].includes(e.code)) e.preventDefault();
      if (e.code === 'F11') { e.preventDefault(); toggleFullscreen(); return; }
      if (!e.repeat) this.tapped.add(e.code);
      this.keys.add(e.code);
      Audio2.unlock();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
    window.addEventListener('mousedown', () => Audio2.unlock());
  },
  // chamado uma vez por quadro lógico, ANTES da lógica
  poll() {
    this.prevPads = this.pads;
    const gp = navigator.getGamepads ? navigator.getGamepads() : [];
    const list = [];
    for (const p of gp) if (p && p.connected) list.push(this.readPad(p));
    this.pads = list;
  },
  // chamado DEPOIS da lógica do quadro
  endFrame() {
    this.prevKeys = new Set(this.keys);
    this.tapped.clear();
  },
  readPad(p) {
    const b = (i) => !!(p.buttons[i] && (p.buttons[i].pressed || p.buttons[i].value > 0.5));
    const ax = p.axes[0] || 0, ay = p.axes[1] || 0;
    return {
      left: ax < -0.45 || b(14), right: ax > 0.45 || b(15), up: ay < -0.5 || b(12), down: ay > 0.5 || b(13),
      jump: b(0), shoot: b(2) || b(7), dash: b(1) || b(5), ex: b(3), lock: b(4) || b(6), swap: b(8) || b(10) || b(11),
      start: b(9), back: b(8) || b(1), ok: b(0),
    };
  },
  keyDown(code) { return this.keys.has(code) || this.tapped.has(code); },
  keyPressed(code) { return this.tapped.has(code) || (this.keys.has(code) && !this.prevKeys.has(code)); },
  anyKey(list) { return list.some((c) => this.keys.has(c) || this.tapped.has(c)); },
  anyKeyPressed(list) { return list.some((c) => this.keyPressed(c)); },
  padDown(i, act) { const p = this.pads[i]; return !!(p && p[act]); },
  padPressed(i, act) { const p = this.pads[i], q = this.prevPads[i]; return !!(p && p[act] && !(q && q[act])); },
  // estado de ações para um jogador: scheme = 'solo' | 'p1' | 'p2', pad = índice do controle (-1 = qualquer)
  player(scheme, padIdx) {
    const km = KEYMAPS[scheme];
    const out = {}, pr = {};
    for (const a of ACTIONS) {
      let d = this.anyKey(km[a]), p = this.anyKeyPressed(km[a]);
      if (padIdx === -1) {
        for (let i = 0; i < this.pads.length; i++) { d = d || this.padDown(i, a); p = p || this.padPressed(i, a); }
      } else if (padIdx != null) { d = d || this.padDown(padIdx, a); p = p || this.padPressed(padIdx, a); }
      out[a] = d; pr[a] = p;
    }
    return { down: out, pressed: pr };
  },
  menu(act) {
    let p = this.anyKeyPressed(MENU_KEYS[act]);
    for (let i = 0; i < this.pads.length; i++) {
      if (act === 'ok') p = p || this.padPressed(i, 'ok') || this.padPressed(i, 'start');
      else if (act === 'back') p = p || this.padPressed(i, 'back');
      else p = p || this.padPressed(i, act);
    }
    return p;
  },
  pausePressed() {
    let p = this.keyPressed('Escape') || this.keyPressed('KeyP');
    for (let i = 0; i < this.pads.length; i++) p = p || this.padPressed(i, 'start');
    return p;
  },
};

function toggleFullscreen(force) {
  const want = force != null ? force : !document.fullscreenElement;
  try {
    if (window.hwApp && window.hwApp.setFullscreen) { window.hwApp.setFullscreen(want); }
    else if (want) document.documentElement.requestFullscreen && document.documentElement.requestFullscreen().catch(() => {});
    else document.exitFullscreen && document.exitFullscreen().catch(() => {});
  } catch (e) {}
  Save.data.settings.fullscreen = want; Save.write();
}

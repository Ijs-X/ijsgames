'use strict';
// ============================================================================
// Áudio todo sintetizado: efeitos + big band/ragtime procedural (sem arquivos)
// ============================================================================
const Audio2 = {
  ctx: null, master: null, musicBus: null, sfxBus: null, noiseBuf: null,
  unlocked: false,
  unlock() {
    if (this.unlocked) { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.9;
      // compressor suave para colar a mixagem
      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.004; comp.release.value = 0.2;
      // "rádio antigo": corta graves e agudos extremos
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 70;
      const lp = this.ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 7200;
      this.master.connect(hp); hp.connect(lp); lp.connect(comp); comp.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain(); this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain(); this.sfxBus.connect(this.master);
      this.applyVolumes();
      const len = this.ctx.sampleRate * 2;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      this.unlocked = true;
      // chiado de vinil constante bem baixinho
      this.vinyl();
      if (Music.pending) { const p = Music.pending; Music.pending = null; Music.play(p); }
    } catch (e) { console.warn('audio', e); }
  },
  applyVolumes() {
    if (!this.ctx) return;
    const s = Save.data.settings;
    this.musicBus.gain.value = s.music * 0.55;
    this.sfxBus.gain.value = s.sfx * 0.8;
  },
  now() { return this.ctx ? this.ctx.currentTime : 0; },
  vinyl() {
    const c = this.ctx;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.loop = true;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 3200; f.Q.value = 0.6;
    const g = c.createGain(); g.gain.value = 0.012;
    src.connect(f); f.connect(g); g.connect(this.musicBus); src.start();
    // estalos
    const pop = () => {
      if (!this.ctx) return;
      if (Math.random() < 0.7) this.noise({ dur: 0.008, vol: rand(0.03, 0.09), freq: rand(1500, 5000), q: 1, bus: this.musicBus });
      setTimeout(pop, rand(120, 900));
    };
    pop();
  },
  // --- blocos básicos -------------------------------------------------------
  tone(o) {
    if (!this.ctx) return;
    const c = this.ctx, t = o.t != null ? o.t : c.currentTime;
    const osc = c.createOscillator(); osc.type = o.type || 'square';
    osc.frequency.setValueAtTime(o.freq, t);
    if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + (o.slideT || o.dur));
    if (o.detune) osc.detune.value = o.detune;
    const g = c.createGain();
    const a = o.attack || 0.004, v = o.vol || 0.2, d = o.dur || 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    let node = osc;
    if (o.filter) {
      const f = c.createBiquadFilter(); f.type = o.filterType || 'lowpass'; f.frequency.setValueAtTime(o.filter, t);
      if (o.filterTo) f.frequency.exponentialRampToValueAtTime(o.filterTo, t + d);
      f.Q.value = o.q || 1; osc.connect(f); node = f;
    }
    node.connect(g); g.connect(o.bus || this.sfxBus);
    osc.start(t); osc.stop(t + d + 0.05);
  },
  noise(o) {
    if (!this.ctx) return;
    const c = this.ctx, t = o.t != null ? o.t : c.currentTime;
    const src = c.createBufferSource(); src.buffer = this.noiseBuf;
    src.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.freq || 1000, t);
    if (o.freqTo) f.frequency.exponentialRampToValueAtTime(o.freqTo, t + o.dur);
    f.Q.value = o.q || 1;
    const g = c.createGain(); const v = o.vol || 0.2;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.002));
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    src.connect(f); f.connect(g); g.connect(o.bus || this.sfxBus);
    src.start(t, Math.random() * 1.5); src.stop(t + o.dur + 0.05);
  },
  // limita repetição de efeitos muito frequentes
  _last: {},
  gate(name, gap) {
    const n = performance.now();
    if (this._last[name] && n - this._last[name] < gap) return false;
    this._last[name] = n; return true;
  },
};

// biblioteca de efeitos ---------------------------------------------------------
const SFX = {
  shootTecla() { if (!Audio2.gate('st', 55)) return; Audio2.tone({ type: 'square', freq: rand(900, 1100), slide: 500, dur: 0.05, vol: 0.05, filter: 3000 }); Audio2.noise({ dur: 0.03, vol: 0.05, freq: 4500, q: 2 }); },
  shootClique() { if (!Audio2.gate('sc', 50)) return; Audio2.tone({ type: 'triangle', freq: rand(1500, 1700), slide: 2400, dur: 0.04, vol: 0.07 }); },
  jump() { Audio2.tone({ type: 'square', freq: 260, slide: 620, dur: 0.12, vol: 0.06, filter: 1800 }); },
  land() { Audio2.noise({ dur: 0.06, vol: 0.08, freq: 300, q: 0.8, type: 'lowpass' }); },
  dash() { Audio2.noise({ dur: 0.22, vol: 0.16, freq: 600, freqTo: 3500, q: 1.4 }); Audio2.tone({ type: 'sawtooth', freq: 180, slide: 90, dur: 0.15, vol: 0.04, filter: 900 }); },
  parry() {
    Audio2.tone({ type: 'square', freq: 1318, dur: 0.18, vol: 0.09, filter: 5000 });
    Audio2.tone({ type: 'square', freq: 1760, dur: 0.3, vol: 0.08, filter: 5000, t: Audio2.now() + 0.06 });
    Audio2.noise({ dur: 0.12, vol: 0.12, freq: 6000, q: 3 });
  },
  hurt() {
    Audio2.tone({ type: 'sawtooth', freq: 300, slide: 70, dur: 0.4, vol: 0.14, filter: 1400 });
    Audio2.tone({ type: 'square', freq: 318, slide: 80, dur: 0.4, vol: 0.08, filter: 1200 });
    Audio2.noise({ dur: 0.25, vol: 0.18, freq: 800, q: 0.7 });
  },
  hitBoss() { if (!Audio2.gate('hb', 45)) return; Audio2.noise({ dur: 0.05, vol: 0.06, freq: rand(1800, 2600), q: 4 }); },
  hitEnemy() { Audio2.noise({ dur: 0.1, vol: 0.12, freq: 900, q: 1 }); Audio2.tone({ type: 'square', freq: 220, slide: 110, dur: 0.1, vol: 0.05 }); },
  pop() { Audio2.tone({ type: 'sine', freq: 500, slide: 1400, dur: 0.08, vol: 0.12 }); Audio2.noise({ dur: 0.06, vol: 0.1, freq: 2500, q: 1 }); },
  ex() {
    Audio2.noise({ dur: 0.5, vol: 0.3, freq: 200, freqTo: 2500, q: 0.8 });
    Audio2.tone({ type: 'sawtooth', freq: 110, slide: 55, dur: 0.45, vol: 0.16, filter: 800 });
    Audio2.tone({ type: 'square', freq: 660, slide: 1320, dur: 0.2, vol: 0.06, filter: 3000 });
  },
  superMove() {
    const t = Audio2.now();
    [523, 659, 784, 1046].forEach((f, i) => Audio2.tone({ type: 'square', freq: f, dur: 0.5, vol: 0.06, filter: 4000, t: t + i * 0.06 }));
    Audio2.noise({ dur: 0.9, vol: 0.25, freq: 400, freqTo: 6000, q: 0.6 });
  },
  card() { Audio2.tone({ type: 'triangle', freq: 1568, dur: 0.15, vol: 0.12 }); Audio2.tone({ type: 'triangle', freq: 2093, dur: 0.2, vol: 0.1, t: Audio2.now() + 0.05 }); },
  explode(big) {
    Audio2.noise({ dur: big ? 1.1 : 0.45, vol: big ? 0.45 : 0.25, freq: 900, freqTo: 80, q: 0.6, type: 'lowpass' });
    Audio2.tone({ type: 'sine', freq: big ? 120 : 160, slide: 35, dur: big ? 0.9 : 0.35, vol: big ? 0.35 : 0.2 });
  },
  thud() { Audio2.tone({ type: 'sine', freq: 140, slide: 40, dur: 0.3, vol: 0.3 }); Audio2.noise({ dur: 0.2, vol: 0.2, freq: 250, q: 0.7, type: 'lowpass' }); },
  whistle() { Audio2.tone({ type: 'sine', freq: 1200, slide: 400, dur: 0.6, vol: 0.08 }); },
  zap() { if (!Audio2.gate('zap', 60)) return; Audio2.tone({ type: 'sawtooth', freq: rand(60, 90), dur: 0.25, vol: 0.12, filter: 2500, q: 6 }); Audio2.noise({ dur: 0.2, vol: 0.12, freq: 5000, q: 2 }); },
  laser() { Audio2.tone({ type: 'sawtooth', freq: 880, slide: 220, dur: 0.6, vol: 0.08, filter: 3000, q: 4 }); },
  charge() { Audio2.tone({ type: 'square', freq: 150, slide: 900, dur: 0.8, vol: 0.06, filter: 1500, filterTo: 6000 }); },
  boing() { Audio2.tone({ type: 'sine', freq: 180, slide: 520, dur: 0.25, vol: 0.18 }); Audio2.tone({ type: 'sine', freq: 520, slide: 200, dur: 0.25, vol: 0.12, t: Audio2.now() + 0.12 }); },
  bell() { [880, 1320, 1760].forEach((f, i) => Audio2.tone({ type: 'sine', freq: f, dur: 1.2 - i * 0.2, vol: 0.12 - i * 0.03 })); },
  click() { Audio2.tone({ type: 'square', freq: 1200, dur: 0.03, vol: 0.06, filter: 4000 }); },
  menuMove() { Audio2.tone({ type: 'triangle', freq: 660, dur: 0.06, vol: 0.08 }); },
  menuOk() { Audio2.tone({ type: 'triangle', freq: 880, dur: 0.08, vol: 0.1 }); Audio2.tone({ type: 'triangle', freq: 1320, dur: 0.12, vol: 0.09, t: Audio2.now() + 0.05 }); },
  ready() {
    const t = Audio2.now();
    [[392, 0], [523, 0.12], [659, 0.24], [784, 0.36], [1046, 0.52]].forEach(([f, d]) => {
      Audio2.tone({ type: 'sawtooth', freq: f, dur: d === 0.52 ? 0.7 : 0.14, vol: 0.07, filter: 2600, t: t + d });
      Audio2.tone({ type: 'square', freq: f / 2, dur: d === 0.52 ? 0.7 : 0.14, vol: 0.04, filter: 1500, t: t + d });
    });
  },
  knockout() {
    const t = Audio2.now();
    Audio2.noise({ dur: 1.6, vol: 0.35, freq: 7000, q: 0.5, type: 'highpass', t });
    [[523, 0], [392, 0.15], [523, 0.3], [784, 0.45]].forEach(([f, d]) => Audio2.tone({ type: 'sawtooth', freq: f, dur: 0.5, vol: 0.09, filter: 3000, t: t + d }));
    this.bell();
  },
  death() {
    const t = Audio2.now();
    [523, 494, 466, 440].forEach((f, i) => Audio2.tone({ type: 'sawtooth', freq: f, slide: i === 3 ? 220 : null, dur: i === 3 ? 1.2 : 0.3, vol: 0.08, filter: 1800, t: t + i * 0.32 }));
  },
  revive() { const t = Audio2.now(); [660, 880, 1100, 1320].forEach((f, i) => Audio2.tone({ type: 'triangle', freq: f, dur: 0.2, vol: 0.1, t: t + i * 0.07 })); },
  phase() { Audio2.tone({ type: 'sawtooth', freq: 98, slide: 49, dur: 0.9, vol: 0.18, filter: 600 }); Audio2.noise({ dur: 0.8, vol: 0.2, freq: 3000, freqTo: 200, q: 0.5 }); },
  paper() { if (!Audio2.gate('pp', 70)) return; Audio2.noise({ dur: 0.12, vol: 0.1, freq: 3500, q: 0.6 }); },
  tick() { Audio2.tone({ type: 'square', freq: 2400, dur: 0.02, vol: 0.05, filter: 6000 }); },
};

// ============================================================================
// Música: big band / ragtime gerado por semente
// ============================================================================
const CHORDS = {
  maj: [0, 4, 7], '6': [0, 4, 7, 9], maj7: [0, 4, 7, 11], '7': [0, 4, 7, 10], m: [0, 3, 7], m7: [0, 3, 7, 10],
  m6: [0, 3, 7, 9], dim: [0, 3, 6, 9], aug: [0, 4, 8], '9': [0, 4, 7, 10, 14],
};
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

const Music = {
  song: null, playing: false, timer: null, nextT: 0, step: 0, pending: null, intensity: 0, vol: null,
  // song: {bpm, key, prog:[[deg,type],...], seed, lead:'brass'|'clarinet'|'organ', mood:'happy'|'minor'|'spooky'|'march'}
  play(song) {
    if (!Audio2.ctx) { this.pending = song; return; }
    if (this.song && song && this.song.name === song.name && this.playing) return;
    this.stop();
    if (!song) return;
    this.song = song;
    this.vol = Audio2.ctx.createGain(); this.vol.gain.value = 1; this.vol.connect(Audio2.musicBus);
    this.genMelody();
    this.playing = true; this.step = 0; this.intensity = 0;
    this.nextT = Audio2.now() + 0.08;
    this.timer = setInterval(() => this.schedule(), 25);
  },
  stop(fade) {
    if (this.timer) clearInterval(this.timer);
    this.timer = null; this.playing = false;
    if (this.vol && Audio2.ctx) {
      const v = this.vol, t = Audio2.now();
      v.gain.setValueAtTime(v.gain.value, t);
      v.gain.linearRampToValueAtTime(0, t + (fade || 0.15));
      setTimeout(() => { try { v.disconnect(); } catch (e) {} }, (fade || 0.15) * 1000 + 300);
    }
    this.vol = null; this.song = null;
  },
  setIntensity(i) { this.intensity = i; },
  genMelody() {
    const s = this.song, r = rng(s.seed || 7);
    const bars = s.prog.length;
    // ritmos de 8 colcheias (1 = toca, 2 = segura, 0 = pausa)
    const rhythms = [
      [1, 0, 1, 1, 0, 1, 2, 0], [1, 1, 1, 0, 1, 2, 2, 0], [1, 2, 0, 1, 1, 1, 1, 0], [0, 1, 1, 1, 2, 1, 1, 2],
      [1, 0, 0, 1, 1, 0, 1, 1], [1, 1, 0, 1, 0, 1, 1, 2], [1, 2, 2, 2, 1, 1, 1, 1], [1, 1, 1, 1, 1, 2, 2, 2],
    ];
    const motif = (len) => { const m = []; for (let i = 0; i < len; i++) m.push(rhythms[Math.floor(r() * rhythms.length)]); return m; };
    const A = motif(2), B = motif(2);
    const form = [];
    for (let b = 0; b < bars; b += 2) form.push(((b / 2) % 4 === 2) ? B : A);
    const notes = []; // por colcheia: null | {m, len}
    let prev = 72 + s.key;
    const scale = s.mood === 'minor' || s.mood === 'spooky' ? [0, 2, 3, 5, 7, 8, 10, 11] : [0, 2, 4, 5, 7, 9, 10];
    for (let b = 0; b < bars; b++) {
      const rh = form[Math.floor(b / 2)][b % 2];
      const [deg, typ] = s.prog[b];
      const ct = CHORDS[typ].map((x) => (x + deg + s.key) % 12);
      for (let i = 0; i < 8; i++) {
        if (rh[i] === 1) {
          // nota: tempo forte = nota do acorde, fraco = escala
          const pool = [];
          for (let m = 64 + s.key - 2; m <= 84 + s.key; m++) {
            const pc = ((m % 12) + 12) % 12;
            const inChord = ct.includes(pc);
            const inScale = scale.includes(((pc - s.key) % 12 + 12) % 12);
            if ((i % 2 === 0 && inChord) || (i % 2 === 1 && (inScale || inChord))) pool.push(m);
          }
          pool.sort((a, b2) => Math.abs(a - prev) - Math.abs(b2 - prev));
          const pick = pool[Math.min(pool.length - 1, Math.floor(r() * r() * 5))];
          let len = 1; while (i + len < 8 && rh[i + len] === 2) len++;
          notes.push({ m: pick, len }); prev = pick;
        } else notes.push(null);
      }
    }
    this.melody = notes;
  },
  schedule() {
    if (!this.playing || !Audio2.ctx) return;
    const s = this.song;
    const spb = 60 / (s.bpm * (1 + this.intensity * 0.06)); // segundos por semínima
    while (this.nextT < Audio2.now() + 0.15) {
      const st = this.step;
      const eighth = st % 2; // 0 = cabeça do tempo, 1 = contratempo
      const dur8 = eighth === 0 ? spb * (s.swing || 0.62) : spb * (1 - (s.swing || 0.62));
      this.playStep(st, this.nextT, spb);
      this.nextT += dur8;
      this.step++;
    }
  },
  playStep(st, t, spb) {
    const s = this.song, bus = this.vol;
    if (!bus) return;
    const bars = s.prog.length;
    const e = st % (bars * 8);          // colcheia dentro do refrão
    const bar = Math.floor(e / 8), i8 = e % 8, beat = Math.floor(i8 / 2), off = i8 % 2;
    const [deg, typ] = s.prog[bar];
    const nextC = s.prog[(bar + 1) % bars];
    const root = 36 + s.key + deg;
    const ct = CHORDS[typ];
    const I = this.intensity;
    const mood = s.mood || 'happy';
    // ---- bateria
    if (off === 0) {
      if (beat === 0 || beat === 2 || (mood === 'march')) {
        Audio2.tone({ type: 'sine', freq: 120, slide: 42, dur: 0.18, vol: 0.32, t, bus });
      }
      if (beat === 1 || beat === 3) {
        Audio2.noise({ dur: mood === 'spooky' ? 0.08 : 0.16, vol: 0.12 + I * 0.03, freq: 1800, q: 0.7, t, bus });
      }
    }
    // prato de condução suingado
    if (off === 0 || I > 0 || beat % 2 === 1) Audio2.noise({ dur: 0.05, vol: 0.035 + I * 0.012, freq: 8000, q: 1.5, type: 'highpass', t, bus });
    // ---- baixo (andante)
    if (off === 0) {
      let m;
      if (beat === 0) m = root;
      else if (beat === 1) m = root + ct[1 % ct.length];
      else if (beat === 2) m = root + ct[2 % ct.length];
      else { const nr = 36 + s.key + nextC[0]; m = nr + (Math.random() < 0.5 ? -1 : 1); }
      Audio2.tone({ type: 'triangle', freq: mtof(m), dur: spb * 0.9, vol: 0.32, t, bus, attack: 0.008 });
      Audio2.tone({ type: 'sawtooth', freq: mtof(m), dur: spb * 0.4, vol: 0.05, t, bus, filter: 500 });
    }
    // ---- piano stride (mão esquerda alterna baixo e acorde)
    if (off === 0 && mood !== 'spooky') {
      if (beat === 0 || beat === 2) {
        Audio2.tone({ type: 'triangle', freq: mtof(root + 12 + (beat === 2 ? ct[2] : 0)), dur: 0.22, vol: 0.12, t, bus });
      } else {
        for (const x of ct.slice(0, 3)) Audio2.tone({ type: 'square', freq: mtof(root + 24 + x), dur: 0.14, vol: 0.028, t, bus, filter: 2200 });
      }
    }
    if (mood === 'spooky' && off === 0 && beat === 0) {
      for (const x of ct) Audio2.tone({ type: 'sine', freq: mtof(root + 24 + x), dur: spb * 3.5, vol: 0.035, t, bus, attack: 0.3 });
    }
    // ---- melodia (metais / clarinete)
    const n = this.melody[e];
    if (n) {
      const len = n.len * spb * 0.5 * 0.95;
      const lead = s.lead || 'brass';
      if (lead === 'brass') {
        Audio2.tone({ type: 'sawtooth', freq: mtof(n.m), dur: len + 0.05, vol: 0.06, t, bus, filter: 1200, filterTo: 3200, attack: 0.02 });
        Audio2.tone({ type: 'square', freq: mtof(n.m - 12), dur: len, vol: 0.025, t, bus, filter: 1500, attack: 0.02 });
      } else if (lead === 'clarinet') {
        Audio2.tone({ type: 'square', freq: mtof(n.m), dur: len + 0.05, vol: 0.05, t, bus, filter: 2000, attack: 0.015 });
      } else if (lead === 'organ') {
        Audio2.tone({ type: 'sine', freq: mtof(n.m), dur: len + 0.1, vol: 0.08, t, bus, attack: 0.01 });
        Audio2.tone({ type: 'sine', freq: mtof(n.m + 12), dur: len + 0.1, vol: 0.04, t, bus, attack: 0.01 });
        Audio2.tone({ type: 'square', freq: mtof(n.m - 12), dur: len, vol: 0.02, t, bus, filter: 900 });
      } else { // xilofone
        Audio2.tone({ type: 'sine', freq: mtof(n.m + 12), dur: 0.25, vol: 0.09, t, bus });
        Audio2.tone({ type: 'triangle', freq: mtof(n.m + 24), dur: 0.08, vol: 0.03, t, bus });
      }
      // segunda voz em terça quando a luta esquenta
      if (I >= 2) Audio2.tone({ type: 'sawtooth', freq: mtof(n.m - 4), dur: len, vol: 0.025, t, bus, filter: 1800, attack: 0.02 });
    }
    // ---- naipe de metais no fim da frase
    if (I >= 1 && bar % 4 === 3 && (i8 === 3 || i8 === 6)) {
      for (const x of ct) Audio2.tone({ type: 'sawtooth', freq: mtof(root + 36 + x), dur: 0.16, vol: 0.022, t, bus, filter: 2400 });
    }
  },
};

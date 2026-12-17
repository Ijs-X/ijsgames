'use strict';
// ============================================================================
// LUMI — som: música ambiente gerada na hora + efeitos (tudo com WebAudio)
// ============================================================================
const Sound = {
  ctx: null, master: null, music: null, sfx: null, rev: null,
  musicVol: 0.7, sfxVol: 0.8, timer: null, chapter: 0, step: 0, started: false,
  // escalas pentatônicas por capítulo (notas MIDI)
  SCALES: [
    [57, 60, 62, 64, 67, 69, 72, 74, 76],   // Lá menor pentatônica
    [55, 57, 59, 62, 64, 67, 69, 71, 74],   // Sol maior pentatônica
    [52, 55, 57, 59, 62, 64, 67, 69, 71],   // Mi menor
    [53, 55, 57, 60, 62, 65, 67, 69, 72],   // Fá maior
    [50, 53, 55, 57, 60, 62, 65, 67, 69],   // Ré menor
    [60, 62, 64, 67, 69, 72, 74, 76, 79],   // final, Dó maior
  ],
  CHORDS: [
    [[45, 52, 57, 60], [41, 48, 53, 57], [43, 50, 55, 59], [40, 47, 52, 55]],
    [[43, 50, 55, 59], [40, 47, 52, 55], [36, 43, 48, 52], [38, 45, 50, 54]],
    [[40, 47, 52, 55], [36, 43, 48, 52], [43, 50, 55, 59], [38, 45, 50, 54]],
    [[41, 48, 53, 57], [38, 45, 50, 53], [36, 43, 48, 52], [43, 50, 55, 58]],
    [[38, 45, 50, 53], [34, 41, 46, 50], [36, 43, 48, 52], [33, 40, 45, 49]],
    [[36, 43, 48, 52], [41, 48, 53, 57], [43, 50, 55, 59], [45, 52, 57, 60]],
  ],
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.master.gain.value = 0.9; this.master.connect(c.destination);
    // reverb simples (ruído decaindo)
    this.rev = c.createConvolver();
    const len = c.sampleRate * 2.8, buf = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = buf.getChannelData(ch); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6); }
    this.rev.buffer = buf;
    const revGain = c.createGain(); revGain.gain.value = 0.55; this.rev.connect(revGain).connect(this.master);
    this.music = c.createGain(); this.music.gain.value = this.musicVol * 0.5; this.music.connect(this.master); this.music.connect(this.rev);
    this.sfx = c.createGain(); this.sfx.gain.value = this.sfxVol; this.sfx.connect(this.master); this.sfx.connect(this.rev);
  },
  setVolumes(m, s) {
    this.musicVol = m; this.sfxVol = s;
    if (this.music) this.music.gain.setTargetAtTime(m * 0.5, this.ctx.currentTime, 0.1);
    if (this.sfx) this.sfx.gain.setTargetAtTime(s, this.ctx.currentTime, 0.1);
  },
  f(m) { return 440 * Math.pow(2, (m - 69) / 12); },
  // nota de sino suave
  bell(m, t0, vol = 0.18, dest = null, dur = 2.2) {
    const c = this.ctx; if (!c) return;
    const t = t0 || c.currentTime;
    const o = c.createOscillator(), o2 = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = this.f(m);
    o2.type = 'sine'; o2.frequency.value = this.f(m) * 2.76; // parcial "de sino"
    const g2 = c.createGain(); g2.gain.value = 0.18;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); o2.connect(g2).connect(g); g.connect(dest || this.music);
    o.start(t); o2.start(t); o.stop(t + dur + 0.05); o2.stop(t + dur + 0.05);
  },
  pad(notes, t, dur) {
    const c = this.ctx;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900; lp.Q.value = 0.4;
    const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.05, t + dur * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + dur * 1.05);
    lp.connect(g).connect(this.music);
    for (const n of notes) for (const det of [-6, 6]) {
      const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = this.f(n); o.detune.value = det;
      o.connect(lp); o.start(t); o.stop(t + dur * 1.1);
    }
  },
  startMusic(chapter) {
    this.init(); if (!this.ctx) return;
    if (this.started && this.chapter === chapter) return;
    this.chapter = chapter; this.started = true; this.step = 0;
    if (this.timer) clearInterval(this.timer);
    let next = this.ctx.currentTime + 0.1;
    const BAR = 4.8;
    const tick = () => {
      const c = this.ctx; if (!c) return;
      while (next < c.currentTime + 1.5) {
        const ch = this.CHORDS[this.chapter][this.step % 4];
        this.pad(ch, next, BAR);
        // sininhos espalhados pelo compasso
        const sc = this.SCALES[this.chapter];
        const n = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < n; i++) {
          const tt = next + Math.random() * BAR;
          const note = sc[Math.floor(Math.random() * sc.length)] + (Math.random() < 0.25 ? 12 : 0);
          this.bell(note, tt, 0.05 + Math.random() * 0.05, null, 2.5);
        }
        // baixo
        const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = this.f(ch[0] - 12);
        g.gain.setValueAtTime(0.0001, next); g.gain.linearRampToValueAtTime(0.07, next + 0.6); g.gain.linearRampToValueAtTime(0.0001, next + BAR);
        o.connect(g).connect(this.music); o.start(next); o.stop(next + BAR + 0.1);
        next += BAR; this.step++;
      }
    };
    tick(); this.timer = setInterval(tick, 500);
  },
  // grilos de fundo (bem baixinho)
  // ---------------- efeitos
  noiseBurst(dur, freq, vol, t0) {
    const c = this.ctx; if (!c) return;
    const t = t0 || c.currentTime;
    const b = c.createBuffer(1, Math.max(1, c.sampleRate * dur), c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(); s.buffer = b;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.2;
    const g = c.createGain(); g.gain.value = vol; s.connect(f).connect(g).connect(this.sfx); s.start(t);
  },
  place() { this.init(); this.noiseBurst(0.06, 2400, 0.35); this.bell(this.SCALES[this.chapter][2] + 12, 0, 0.12, this.sfx, 0.5); },
  rotate() { this.init(); this.noiseBurst(0.12, 3200, 0.22); },
  remove() { this.init(); this.noiseBurst(0.08, 1200, 0.3); },
  select() { this.init(); this.bell(this.SCALES[this.chapter][4] + 12, 0, 0.07, this.sfx, 0.35); },
  deny() { this.init(); const c = this.ctx; if (!c) return; const o = c.createOscillator(), g = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(220, c.currentTime); o.frequency.exponentialRampToValueAtTime(150, c.currentTime + 0.15); g.gain.setValueAtTime(0.12, c.currentTime); g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + 0.2); o.connect(g).connect(this.sfx); o.start(); o.stop(c.currentTime + 0.25); },
  lantern(i) { this.init(); const sc = this.SCALES[this.chapter]; this.bell(sc[(3 + i * 2) % sc.length] + 12, 0, 0.16, this.sfx, 2.5); },
  solved() {
    this.init(); if (!this.ctx) return;
    const sc = this.SCALES[this.chapter], t = this.ctx.currentTime + 0.05;
    [0, 2, 4, 5, 7, 8].forEach((k, i) => this.bell(sc[k % sc.length] + 12, t + i * 0.11, 0.14, this.sfx, 3));
    this.bell(sc[0] + 24, t + 0.75, 0.12, this.sfx, 4);
  },
  ui() { this.init(); this.bell(this.SCALES[this.chapter][5], 0, 0.06, this.sfx, 0.4); },
};

/* <|------------------------------------------------------------------|>
 *  |    _____ _  __   ____  __                                        |
 *  |   | ____| | \ \ / /\ \/ /                                        |
 *  |   |  _| | |  \ V /  \  /                                         |
 *  |   | |___| |___| |   /  \                                         |
 *  |   |_____|_____|_|  /_/\_\        W A R                           |
 *  |------------------------------------------------------------------|
 *  |  Fichier     : js/audio.js                                       |
 *  |  Description : Sons de combat et musique synthwave générés en    |
 *  |                direct (Web Audio), sans aucun fichier audio.     |
 *  |------------------------------------------------------------------|
 *  |  Propriété de ELYX et de Seven. Tous droits réservés.            |
 * <|------------------------------------------------------------------|>
 */

const Sound = {
  ctx: null, master: null, sfx: null, mus: null, noiseBuf: null,
  last: {}, mode: null, timer: 0, step: 0, next: 0, bpm: 104,

  /* Le navigateur n'autorise le son qu'après un premier geste */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.7; this.master.connect(this.ctx.destination);
      this.sfx = this.ctx.createGain(); this.sfx.gain.value = Save.data.sfx ? 0.55 : 0; this.sfx.connect(this.master);
      this.mus = this.ctx.createGain(); this.mus.gain.value = Save.data.music ? 0.32 : 0; this.mus.connect(this.master);
      const len = this.ctx.sampleRate;
      this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = this.noiseBuf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      if (this.mode) this.startMusic();
    } catch (e) { this.ctx = null; }
  },

  setSfx(on) { Save.data.sfx = on; Save.write(); if (this.sfx) this.sfx.gain.value = on ? 0.55 : 0; },
  setMusic(on) { Save.data.music = on; Save.write(); if (this.mus) this.mus.gain.value = on ? 0.32 : 0; },

  /* ---------- Briques sonores ---------- */
  tone(f0, f1, dur, type, vol, t = 0, out = this.sfx, cut = 0) {
    const c = this.ctx, at = c.currentTime + t, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, at);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), at + dur);
    g.gain.setValueAtTime(0.0001, at);
    g.gain.exponentialRampToValueAtTime(vol, at + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    let node = o;
    if (cut) { const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = cut; o.connect(fl); node = fl; }
    node.connect(g); g.connect(out);
    o.start(at); o.stop(at + dur + 0.05);
  },

  noise(dur, vol, type, freq, t = 0, out = this.sfx) {
    const c = this.ctx, at = c.currentTime + t, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noiseBuf; f.type = type; f.frequency.value = freq;
    g.gain.setValueAtTime(vol, at); g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    s.connect(f); f.connect(g); g.connect(out);
    s.start(at, Math.random() * 0.5); s.stop(at + dur + 0.05);
  },

  /* ---------- Bruitages ---------- */
  play(name, x) {
    if (!this.ctx || Game.mode === 'demo' || !Save.data.sfx) return;
    const now = performance.now(), gap = { hit: 45, mine: 90, arrow: 60, corehit: 120, shield: 150, spawn: 120 }[name] || 30;
    if (now - (this.last[name] || 0) < gap) return;
    this.last[name] = now;
    let v = 1;
    if (x !== undefined) {
      const mid = Game.cam.x + Game.view.w / 2;
      v = Math.max(0.15, 1 - Math.abs(x - mid) / 1400);
    }
    const S = {
      hit:     () => { this.noise(0.08, 0.25 * v, 'bandpass', 1800); this.tone(220, 90, 0.08, 'square', 0.05 * v); },
      slash:   () => this.noise(0.12, 0.22 * v, 'highpass', 3000),
      swing:   () => this.noise(0.1, 0.12 * v, 'highpass', 2500),
      stab:    () => { this.noise(0.06, 0.2 * v, 'bandpass', 1200); this.tone(400, 160, 0.07, 'triangle', 0.08 * v); },
      thud:    () => { this.tone(120, 40, 0.25, 'sine', 0.45 * v); this.noise(0.18, 0.25 * v, 'lowpass', 500); },
      arrow:   () => { this.tone(900, 1800, 0.08, 'triangle', 0.05 * v); this.noise(0.06, 0.06 * v, 'highpass', 5000); },
      orb:     () => this.tone(300, 900, 0.25, 'sine', 0.1 * v),
      boom:    () => { this.tone(160, 40, 0.4, 'sine', 0.5 * v); this.noise(0.35, 0.3 * v, 'lowpass', 900); },
      mine:    () => { this.tone(1800, 1700, 0.08, 'triangle', 0.05 * v); this.tone(2600, 2500, 0.06, 'sine', 0.03 * v, 0.02); },
      corehit: () => { this.tone(90, 60, 0.2, 'sawtooth', 0.12 * v, 0, this.sfx, 600); },
      turret:  () => { this.tone(1200, 300, 0.12, 'square', 0.06 * v, 0, this.sfx, 3000); },
      beam:    () => { this.tone(2000, 400, 0.22, 'sawtooth', 0.08 * v, 0, this.sfx, 4000); },
      shield:  () => this.tone(600, 900, 0.15, 'sine', 0.08 * v),
      build:   () => { [0, 0.07, 0.14].forEach((t, i) => this.tone(400 + i * 200, 400 + i * 200, 0.12, 'square', 0.06, t, this.sfx, 2500)); },
      spawn:   () => this.tone(500, 1000, 0.12, 'sine', 0.04),
      buy:     () => this.tone(880, 1320, 0.08, 'triangle', 0.08),
      coin:    () => { this.tone(1320, 1320, 0.08, 'square', 0.05, 0, this.sfx, 3000); this.tone(1760, 1760, 0.15, 'square', 0.05, 0.08, this.sfx, 3000); },
      ability: () => { this.tone(300, 1200, 0.3, 'sawtooth', 0.08, 0, this.sfx, 2500); this.noise(0.3, 0.1, 'highpass', 2000); },
      slam:    () => { this.tone(80, 30, 0.6, 'sine', 0.7 * v); this.noise(0.5, 0.35 * v, 'lowpass', 400); },
      wave:    () => { this.tone(110, 110, 0.9, 'sawtooth', 0.12, 0, this.sfx, 700); this.tone(165, 165, 0.9, 'sawtooth', 0.08, 0.1, this.sfx, 700); },
      boss:    () => { this.tone(70, 35, 1.6, 'sawtooth', 0.25, 0, this.sfx, 500); this.noise(1.4, 0.3, 'lowpass', 300); },
      explode: () => { this.tone(100, 25, 1.4, 'sine', 0.8); this.noise(1.4, 0.5, 'lowpass', 800); },
      win:     () => { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.35, 'square', 0.07, 0.4 + i * 0.13, this.sfx, 3000)); },
      lose:    () => { [392, 330, 262, 196].forEach((f, i) => this.tone(f, f * 0.98, 0.45, 'sawtooth', 0.06, 0.4 + i * 0.18, this.sfx, 1500)); },
      click:   () => this.tone(1400, 1100, 0.04, 'square', 0.04, 0, this.sfx, 3000),
    }[name];
    if (S) S();
  },

  /* ---------- Musique : 'menu' (calme) ou 'battle' (avec batterie) ---------- */
  music(mode) {
    this.mode = mode;
    this.bpm = mode === 'battle' ? 112 : 96;
    if (this.ctx) this.startMusic();
  },

  startMusic() {
    if (this.timer) return;
    this.step = 0; this.next = this.ctx.currentTime + 0.1;
    this.timer = setInterval(() => this.schedule(), 50);
  },

  schedule() {
    if (!this.ctx) return;
    const spb = 60 / this.bpm / 4;
    while (this.next < this.ctx.currentTime + 0.25) {
      this.playStep(this.step, this.next - this.ctx.currentTime);
      this.next += spb; this.step = (this.step + 1) % 64;
    }
  },

  playStep(s, t) {
    if (!Save.data.music || t < 0) return;
    const CH = [[57, 60, 64], [53, 57, 60], [55, 60, 64], [55, 59, 62]];
    const ch = CH[Math.floor(s / 16)], i = s % 16, hz = m => 440 * Math.pow(2, (m - 69) / 12), out = this.mus;
    const battle = this.mode === 'battle';
    if (i === 0) for (const m of ch) this.tone(hz(m), hz(m), 2.2, 'triangle', 0.05, t, out, 1200);
    if ([0, 3, 6, 8, 10, 11, 14].includes(i)) this.tone(hz(ch[0] - 24), hz(ch[0] - 24), 0.22, 'sawtooth', 0.16, t, out, battle ? 520 : 380);
    const arp = ch[i % 3] + 12 + (i % 8 >= 4 ? 12 : 0);
    if (battle || i % 2 === 0) this.tone(hz(arp), hz(arp), 0.14, 'square', battle ? 0.035 : 0.03, t, out, 2200);
    if (!battle) return;
    if (i % 4 === 0) this.tone(140, 40, 0.16, 'sine', 0.5, t, out);
    if (i === 4 || i === 12) this.noise(0.14, 0.18, 'highpass', 1500, t, out);
    if (i % 2 === 1) this.noise(0.03, 0.06, 'highpass', 7000, t, out);
  },
};

// Fully synthesised sound design (Web Audio). No audio files, no network.
// Voice-over: plays /assets/vo/<lang>/<chapter>-<n>.mp3 if the file exists
// (drop real recordings there). Otherwise, if enabled, falls back to the
// device's own *local* speech voice. Nothing is ever sent anywhere.

const MOODS = [
  // chord (Hz), filter cutoff, brightness
  { f: [55, 82.4, 110, 164.8], lp: 520, wind: 0.0 },   // genesis
  { f: [55, 82.4, 123.5, 185], lp: 900, wind: 0.0 },   // reveal
  { f: [49, 73.4, 110, 146.8, 220], lp: 800, wind: 0.0 }, // explore
  { f: [65.4, 98, 130.8, 196], lp: 1400, wind: 0.5 },  // flight
  { f: [55, 82.4, 110, 138.6], lp: 700, wind: 0.0 },   // institution
  { f: [61.7, 92.5, 123.5, 185], lp: 760, wind: 0.0 }, // localisation
  { f: [55, 73.4, 98, 146.8], lp: 640, wind: 0.0 },    // roadmap
  { f: [43.7, 65.4, 87.3, 130.8, 174.6], lp: 1000, wind: 0.0 }, // final
];

export class Sound {
  constructor() {
    this.ctx = null; this.enabled = false; this.volume = 0.6;
    this.voiceOn = false; this.lang = 'ar';
    this.pad = null; this.vo = null; this.voCache = new Map();
  }

  init() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const c = (this.ctx = new AC());
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18; comp.ratio.value = 3;
    this.master.connect(comp).connect(c.destination);

    // procedural room reverb
    const len = c.sampleRate * 3.8, ir = c.createBuffer(2, len, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = ir.getChannelData(ch);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
    }
    this.verb = c.createConvolver(); this.verb.buffer = ir;
    this.wet = c.createGain(); this.wet.gain.value = 0.55;
    this.verb.connect(this.wet).connect(this.master);
    this.dry = c.createGain(); this.dry.gain.value = 0.8; this.dry.connect(this.master);
    this.send = (n) => { n.connect(this.dry); n.connect(this.verb); };

    // air bed (filtered noise) + sub
    const nb = c.createBuffer(1, c.sampleRate * 4, c.sampleRate), nd = nb.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < nd.length; i++) { const w = Math.random() * 2 - 1; b0 = 0.997 * b0 + w * 0.029; b1 = 0.985 * b1 + w * 0.032; b2 = 0.95 * b2 + w * 0.048; nd[i] = (b0 + b1 + b2 + w * 0.05) * 3.2; }
    this.noiseBuf = nb;
    const air = c.createBufferSource(); air.buffer = nb; air.loop = true;
    this.airF = c.createBiquadFilter(); this.airF.type = 'bandpass'; this.airF.frequency.value = 340; this.airF.Q.value = 0.6;
    this.airG = c.createGain(); this.airG.gain.value = 0.05;
    air.connect(this.airF).connect(this.airG); this.send(this.airG); air.start();
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.07; lg.gain.value = 140;
    lfo.connect(lg).connect(this.airF.frequency); lfo.start();

    const sub = c.createOscillator(); sub.frequency.value = 41.2; const sg = c.createGain(); sg.gain.value = 0.07;
    sub.connect(sg).connect(this.master); sub.start();
  }

  async resume() { if (this.ctx && this.ctx.state !== 'running') { try { await this.ctx.resume(); } catch {} } }

  setEnabled(on) {
    this.enabled = on;
    if (on) { this.init(); this.resume(); }
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.linearRampToValueAtTime(on ? this.volume : 0, t + 0.8);
    if (!on) { this.stopVoice(); }
  }

  setVolume(v) {
    this.volume = v;
    if (this.ctx && this.enabled) this.master.gain.linearRampToValueAtTime(v, this.ctx.currentTime + 0.1);
  }

  mood(i) {
    if (!this.ctx) return;
    const c = this.ctx, m = MOODS[i] || MOODS[0], t = c.currentTime;
    if (this.pad) {
      const old = this.pad; old.g.gain.cancelScheduledValues(t);
      old.g.gain.linearRampToValueAtTime(0, t + 3);
      setTimeout(() => old.osc.forEach((o) => { try { o.stop(); } catch {} }), 3500);
    }
    const g = c.createGain(); g.gain.value = 0; g.gain.linearRampToValueAtTime(0.5, t + 3.5);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = m.lp; lp.Q.value = 0.4;
    const swell = c.createOscillator(), sw = c.createGain(); swell.frequency.value = 0.05 + i * 0.004; sw.gain.value = m.lp * 0.35;
    swell.connect(sw).connect(lp.frequency); swell.start();
    const osc = [swell];
    m.f.forEach((f, k) => {
      for (const det of [-5, 4]) {
        const o = c.createOscillator(); o.type = k % 2 ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = det + k;
        const og = c.createGain(); og.gain.value = 0.05 / (1 + k * 0.35);
        o.connect(og).connect(lp); o.start(); osc.push(o);
      }
    });
    lp.connect(g); this.send(g);
    this.pad = { g, osc };
    this.airG.gain.linearRampToValueAtTime(0.05 + m.wind * 0.12, t + 2);
    this.airF.frequency.value = m.wind ? 700 : 340;
  }

  whoosh(power = 1) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(); s.buffer = this.noiseBuf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 0.9;
    f.frequency.setValueAtTime(180, t); f.frequency.exponentialRampToValueAtTime(2600, t + 1.5 * power); f.frequency.exponentialRampToValueAtTime(300, t + 2.6 * power);
    const g = c.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * power, t + 0.9 * power); g.gain.linearRampToValueAtTime(0, t + 2.8 * power);
    s.connect(f).connect(g); this.send(g); s.start(t, Math.random() * 2); s.stop(t + 3 * power);
    this.hit(0.18 * power, 46);
  }

  hit(level = 0.3, freq = 52) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(freq * 2, t); o.frequency.exponentialRampToValueAtTime(freq, t + 0.5);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(level, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 2.4);
    o.connect(g); this.send(g); o.start(t); o.stop(t + 2.5);
  }

  tick(freq = 1240) {
    if (!this.ctx || !this.enabled) return;
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = c.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.05, t + 0.005); g.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
    o.connect(g); this.send(g); o.start(t); o.stop(t + 0.3);
  }

  // ----- voice-over -----
  async _hasFile(url) {
    if (this.voCache.has(url)) return this.voCache.get(url);
    let ok = false;
    try { const r = await fetch(url, { method: 'HEAD' }); ok = r.ok && /audio|mpeg|octet/.test(r.headers.get('content-type') || ''); } catch {}
    this.voCache.set(url, ok); return ok;
  }

  stopVoice() {
    if (this.vo) { try { this.vo.pause(); } catch {} this.vo = null; }
    if ('speechSynthesis' in window) speechSynthesis.cancel();
  }

  async speak(chapterId, n, text, lang) {
    this.stopVoice();
    if (!this.voiceOn || !this.enabled) return { mode: 'none' };
    const url = `${import.meta.env.BASE_URL}assets/vo/${lang}/${chapterId}-${n}.mp3`;
    if (await this._hasFile(url)) {
      const a = new Audio(url); a.volume = Math.min(1, this.volume + 0.2); this.vo = a;
      a.play().catch(() => {}); return { mode: 'recording' };
    }
    if (!('speechSynthesis' in window)) return { mode: 'none' };
    const voices = speechSynthesis.getVoices().filter((v) => v.localService && v.lang.toLowerCase().startsWith(lang));
    if (!voices.length) return { mode: 'none' };
    const u = new SpeechSynthesisUtterance(text); u.voice = voices[0]; u.lang = voices[0].lang; u.rate = 0.92; u.volume = this.volume;
    speechSynthesis.speak(u); return { mode: 'system' };
  }
}

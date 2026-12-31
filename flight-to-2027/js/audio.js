// SPDX-License-Identifier: CC-BY-NC-SA-4.0
// Project: 2027 跨年烟火大会 (flight-to-2027)
// Author: 吮指原味小p (cccwinp) — https://v.douyin.com/0xs1NcfouF0/
// Repo: https://github.com/cccwinp/flight-to-2027
// Non-commercial use only. Keep author attribution & LICENSE notice intact.

// Real Reference Music Engine (assets/bgm.mp3) + Real-Time Bass Analyser + Cinema Spatial Pyrotechnic SFX!
// Tastefully layers realistic harbor firework booms, rising rocket air-whooshes, and Shaku-dama crackling gold rain
// beneath the song so explosions feel tactile, immersive & epic without ever muddying the music!

export class MusicBeatEngine {
  constructor(src = './assets/bgm.mp3') {
    this.src = src;
    this.audioEl = new Audio(src);
    this.audioEl.loop = true;
    this.audioEl.preload = 'auto';
    this.audioEl.crossOrigin = 'anonymous';
    this.audioEl.volume = 0.88;
    this.audioEl.addEventListener('timeupdate', () => this._checkLoopEnd());

    this.loopStart = 0;
    this.loopDuration = null;
    this.holdAtEnd = false;
    this._endFired = false;
    this.onLoopEnd = null;

    this.ctx = null;
    this.analyser = null;
    this.freqData = null;
    this.sfxGain = null;
    this.noiseBuf = null;

    this.isPlaying = false;
    this.muted = false;
    this.bassEnergy = 0;
    this.trebleEnergy = 0;
    this.beatPulse = 0;
    this._prevBass = 0;
    this._lastBoomTime = 0;
    this._lastLaunchTime = 0;
  }

  _ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;

    this.ctx = new AC();
    const mediaSrc = this.ctx.createMediaElementSource(this.audioEl);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 1024;
    this.analyser.smoothingTimeConstant = 0.72;
    this.freqData = new Uint8Array(this.analyser.frequencyBinCount);

    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.muted ? 0 : 0.94;

    mediaSrc.connect(this.analyser);
    this.analyser.connect(this.musicGain);
    this.musicGain.connect(this.ctx.destination);

    // Cinema pyrotechnic SFX bus: independent from BGM mute, with compression and a small harbor echo.
    this.sfxGain = this.ctx.createGain();
    this.sfxGain.gain.value = 0.82;

    this.sfxCompressor = this.ctx.createDynamicsCompressor();
    this.sfxCompressor.threshold.value = -16;
    this.sfxCompressor.knee.value = 18;
    this.sfxCompressor.ratio.value = 8;
    this.sfxCompressor.attack.value = 0.003;
    this.sfxCompressor.release.value = 0.28;
    this.sfxGain.connect(this.sfxCompressor);
    this.sfxCompressor.connect(this.ctx.destination);

    this.sfxDelay = this.ctx.createDelay(1.0);
    this.sfxDelay.delayTime.value = 0.16;
    this.sfxFeedback = this.ctx.createGain();
    this.sfxFeedback.gain.value = 0.20;
    this.sfxWet = this.ctx.createGain();
    this.sfxWet.gain.value = 0.16;
    this.sfxGain.connect(this.sfxDelay);
    this.sfxDelay.connect(this.sfxFeedback);
    this.sfxFeedback.connect(this.sfxDelay);
    this.sfxDelay.connect(this.sfxWet);
    this.sfxWet.connect(this.sfxCompressor);

    const rate = this.ctx.sampleRate;
    const len = Math.floor(rate * 2.0);
    this.noiseBuf = this.ctx.createBuffer(1, len, rate);
    const nd = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
  }

  async play() {
    this._ensureContext();
    this._endFired = false;
    this._seekLoopStart();
    try {
      await this.audioEl.play();
      this._seekLoopStart();
      this.isPlaying = true;
      return true;
    } catch {
      this.isPlaying = false;
      return false;
    }
  }

  setLoopWindow(startSec = 0, durationSec = null, holdAtEnd = false) {
    this.loopStart = Math.max(0, Number(startSec) || 0);
    this.loopDuration = Number.isFinite(durationSec) && durationSec > 1 ? durationSec : null;
    this.holdAtEnd = !!holdAtEnd;
    this._endFired = false;
    this.audioEl.loop = !this.loopDuration;

    if (this.loopDuration) {
      this._seekLoopStart();
      this.audioEl.addEventListener('loadedmetadata', () => this._seekLoopStart(), { once: true });
    }
  }

  _seekLoopStart() {
    if (!this.loopDuration) return;
    const end = this.loopStart + this.loopDuration;
    const current = this.audioEl.currentTime;
    if (!Number.isFinite(current) || current < this.loopStart - 0.25 || current >= end) {
      try {
        this.audioEl.currentTime = this.loopStart;
      } catch {
        // Metadata may not be ready yet; loadedmetadata will retry.
      }
    }
  }

  _checkLoopEnd() {
    if (!this.loopDuration || !this.isPlaying || this.audioEl.paused) return false;
    const end = this.loopStart + this.loopDuration;
    const current = this.audioEl.currentTime;
    if (!Number.isFinite(current) || current < end - 0.03) return false;

    if (this.holdAtEnd) {
      if (!this._endFired) {
        this._endFired = true;
        try {
          this.audioEl.pause();
        } catch {
          // Some browsers may reject pause while media is switching; the overlay still appears.
        }
        if (typeof this.onLoopEnd === 'function') this.onLoopEnd();
      }
      return true;
    }

    this._seekLoopStart();
    return false;
  }

  setMuted(m) {
    // 这个开关只控制背景音乐；烟花音效走独立 SFX 总线，关闭音乐后仍可听到爆炸声。
    this.muted = m;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(m ? 0 : 0.94, this.ctx.currentTime, 0.05);
    }
  }

  playEnvelopeChime() {
    if (!this.ctx || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((frequency, index) => {
      const start = now + index * 0.09;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(frequency, start);
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.105, start + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.72);
      osc.connect(gain);
      gain.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.76);
    });
  }

  getCurrentTime() {
    if (this.isPlaying && !this.audioEl.paused && Number.isFinite(this.audioEl.currentTime)) {
      let t = this.audioEl.currentTime;
      if (this.loopDuration) {
        if (this._checkLoopEnd()) return this.loopDuration;
        const end = this.loopStart + this.loopDuration;
        if (t < this.loopStart - 0.25 || t >= end) {
          this.audioEl.currentTime = this.loopStart;
          t = this.loopStart;
        }
        t = Math.max(0, t - this.loopStart);
      }
      return t;
    }
    return null;
  }

  seek(tSec) {
    if (Number.isFinite(this.audioEl.duration) && this.audioEl.duration > 1) {
      if (this.loopDuration) {
        const relative = ((tSec % this.loopDuration) + this.loopDuration) % this.loopDuration;
        this._endFired = false;
        this.audioEl.currentTime = this.loopStart + relative;
      } else {
        this.audioEl.currentTime = ((tSec % this.audioEl.duration) + this.audioEl.duration) % this.audioEl.duration;
      }
    }
  }

  // Delicate rising firework rocket air-whoosh (subtle spatial ascent sound from the harbor waterline!)
  playRocketLaunch(pan = 0, isHero = false) {
    if (!this.ctx || !this.sfxGain || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    if (!isHero && now - this._lastLaunchTime < 0.28) return;
    this._lastLaunchTime = now;

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const out = panner || this.sfxGain;
    if (panner) {
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(this.sfxGain);
    }

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = isHero ? 2.4 : 3.2;
    bp.frequency.setValueAtTime(isHero ? 520 : 680, now);
    bp.frequency.exponentialRampToValueAtTime(isHero ? 1950 : 2200, now + (isHero ? 0.65 : 0.45));

    const g = this.ctx.createGain();
    const peak = isHero ? 0.22 : 0.11;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isHero ? 0.72 : 0.48));

    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(now, Math.random() * 0.6);
    src.stop(now + (isHero ? 0.75 : 0.52));
  }

  // Cinema 3-layer spatial firework explosion: Sub-Bass Harbor Thump + Gunpowder Air-Crack + Lingering Crackle Sizzle!
  playFireworkBoom(scale = 1.0, pan = 0, type = 'chrysanthemum') {
    if (!this.ctx || !this.sfxGain || !this.isPlaying) return;
    const now = this.ctx.currentTime;
    const isMega = type === 'shakuCrackle' || scale >= 1.85;
    if (!isMega && now - this._lastBoomTime < 0.075) return;
    this._lastBoomTime = now;

    const panner = this.ctx.createStereoPanner ? this.ctx.createStereoPanner() : null;
    const out = panner || this.sfxGain;
    if (panner) {
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(this.sfxGain);
    }

    const s = Math.min(1.6, Math.max(0.4, scale));

    // 1) Deep chest-thump harbor sub-bass shockwave (86Hz -> 24Hz)
    const sub = this.ctx.createOscillator();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(isMega ? 92 : 78, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + (isMega ? 0.62 : 0.42));
    const subG = this.ctx.createGain();
    subG.gain.setValueAtTime(Math.min(0.72, (isMega ? 0.62 : 0.40) * s), now);
    subG.gain.exponentialRampToValueAtTime(0.0001, now + (isMega ? 0.78 : 0.50));
    sub.connect(subG);
    subG.connect(out);
    sub.start(now);
    sub.stop(now + (isMega ? 0.82 : 0.55));

    // 1.5) Long low-frequency powder rumble, especially useful on phone speakers.
    const rumble = this.ctx.createBufferSource();
    rumble.buffer = this.noiseBuf;
    const rumbleLp = this.ctx.createBiquadFilter();
    rumbleLp.type = 'lowpass';
    rumbleLp.frequency.setValueAtTime(isMega ? 260 : 190, now);
    rumbleLp.frequency.exponentialRampToValueAtTime(52, now + (isMega ? 1.10 : 0.78));
    const rumbleG = this.ctx.createGain();
    rumbleG.gain.setValueAtTime(0.0001, now);
    rumbleG.gain.linearRampToValueAtTime((isMega ? 0.23 : 0.14) * s, now + 0.035);
    rumbleG.gain.exponentialRampToValueAtTime(0.0001, now + (isMega ? 1.25 : 0.90));
    rumble.connect(rumbleLp);
    rumbleLp.connect(rumbleG);
    rumbleG.connect(out);
    rumble.start(now, Math.random() * 0.5);
    rumble.stop(now + (isMega ? 1.30 : 0.94));

    // 2) Crisp mid-air gunpowder pop + harbor echo decay
    const pop = this.ctx.createBufferSource();
    pop.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(isMega ? 1350 : 920, now);
    lp.frequency.exponentialRampToValueAtTime(110, now + (isMega ? 0.95 : 0.55));
    const pg = this.ctx.createGain();
    pg.gain.setValueAtTime(Math.min(0.78, (isMega ? 0.66 : 0.46) * s), now);
    pg.gain.exponentialRampToValueAtTime(0.0001, now + (isMega ? 1.10 : 0.62));
    pop.connect(lp);
    lp.connect(pg);
    pg.connect(out);
    pop.start(now, Math.random() * 0.5);
    pop.stop(now + (isMega ? 1.0 : 0.58));

    // 3) Sparkling high-frequency Hanabi crackle / golden rain sizzle!
    const crackleDur = type === 'shakuCrackle' ? 2.7 : type === 'kamuroWillow' || type === 'strobeWillow' ? 1.55 : 1.08;
    const crackle = this.ctx.createBufferSource();
    crackle.buffer = this.noiseBuf;
    crackle.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.Q.value = 1.2;
    hp.frequency.setValueAtTime(type === 'shakuCrackle' ? 6200 : 5200, now + 0.04);
    const cg = this.ctx.createGain();
    const peakC = (type === 'shakuCrackle' ? 0.48 : 0.24) * Math.min(1.4, s);
    cg.gain.setValueAtTime(0.0001, now + 0.03);
    cg.gain.linearRampToValueAtTime(peakC, now + (type === 'shakuCrackle' ? 0.25 : 0.12));
    cg.gain.exponentialRampToValueAtTime(0.0001, now + crackleDur);
    crackle.connect(hp);
    hp.connect(cg);
    cg.connect(out);
    crackle.start(now + 0.03, Math.random() * 0.6);
    crackle.stop(now + crackleDur + 0.05);
  }

  update(dt) {
    this.beatPulse = Math.max(0, this.beatPulse - dt * 3.8);

    if (!this.analyser || !this.freqData || !this.isPlaying || this.audioEl.paused) {
      this.bassEnergy *= 0.92;
      this.trebleEnergy *= 0.92;
      return;
    }

    if (this.loopDuration && this._checkLoopEnd()) return;

    this.analyser.getByteFrequencyData(this.freqData);

    let bassSum = 0;
    for (let i = 1; i <= 10; i++) bassSum += this.freqData[i];
    const bass = bassSum / (10 * 255);

    let trebSum = 0;
    for (let i = 40; i <= 120; i++) trebSum += this.freqData[i];
    const treb = trebSum / (81 * 255);

    const delta = bass - this._prevBass;
    if (delta > 0.065 && bass > 0.42) {
      this.beatPulse = Math.min(1.0, Math.max(this.beatPulse, delta * 6.5));
    }
    this._prevBass = bass;

    this.bassEnergy += (bass - this.bassEnergy) * Math.min(1, dt * 14);
    this.trebleEnergy += (treb - this.trebleEnergy) * Math.min(1, dt * 10);
  }
}

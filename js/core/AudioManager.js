/**
 * AudioManager.js
 * Sintetizador de efectos de sonido y ambiente en tiempo real usando Web Audio API.
 * Evita dependencias externas y funciona offline/en cualquier navegador moderno.
 */

export class AudioManager {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientGain = null;
    this.ambientStarted = false;
  }

  /** Inicializa o reactiva el AudioContext tras la primera interacción del usuario */
  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.ambientStarted && this.ctx) {
      this.startAmbientWind();
    }
  }

  startAmbientWind() {
    if (!this.ctx || this.ambientStarted) return;
    this.ambientStarted = true;
    const bufferSize = this.ctx.sampleRate * 2;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      data[i] = (lastOut + 0.02 * white) / 1.02;
      lastOut = data[i];
      data[i] *= 1.8;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 340;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0.055;

    noise.connect(filter);
    filter.connect(this.ambientGain);
    this.ambientGain.connect(this.ctx.destination);
    noise.start();
  }

  playTone(freq, duration = 0.15, type = 'sine', volume = 0.15, slideTo = null) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + duration);
    }
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  playNoise(duration = 0.12, filterFreq = 900, volume = 0.14) {
    if (this.muted || !this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * duration);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const ch = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / len);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  playStep(running = false) {
    this.playNoise(0.06, running ? 550 : 380, running ? 0.08 : 0.045);
  }

  playJump() {
    this.playTone(170, 0.14, 'triangle', 0.1, 310);
  }

  playMelee(toolId) {
    if (toolId === 'pickaxe') {
      this.playNoise(0.11, 1400, 0.16);
      this.playTone(540, 0.12, 'square', 0.08, 220);
    } else if (toolId === 'torch') {
      this.playNoise(0.16, 700, 0.15);
    } else {
      this.playNoise(0.09, 1200, 0.13);
      this.playTone(260, 0.09, 'sawtooth', 0.06, 120);
    }
  }

  playBowShoot() {
    this.playTone(340, 0.12, 'triangle', 0.14, 110);
    this.playNoise(0.08, 2100, 0.08);
  }

  playHit() {
    this.playTone(130, 0.14, 'sawtooth', 0.16, 55);
  }

  playPlayerHurt() {
    this.playTone(190, 0.22, 'sawtooth', 0.2, 70);
  }

  playPickup() {
    this.playTone(520, 0.09, 'sine', 0.12, 760);
    setTimeout(() => this.playTone(780, 0.11, 'sine', 0.1, 980), 65);
  }

  playHeal() {
    this.playTone(440, 0.16, 'sine', 0.12, 660);
    setTimeout(() => this.playTone(660, 0.2, 'sine', 0.12, 880), 90);
  }

  playLevelUp() {
    const notes = [440, 554, 659, 880];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.24, 'triangle', 0.14), idx * 90);
    });
  }

  playPuzzleSolved() {
    [330, 440, 587, 784].forEach((n, idx) => {
      setTimeout(() => this.playTone(n, 0.28, 'sine', 0.13), idx * 100);
    });
  }
}

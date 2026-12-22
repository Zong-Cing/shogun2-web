// Procedural WebAudio Synthesizer for Total War: Shogun 2 Atmosphere
// Synthesizes Taiko war drums, Horagai conch shell horn, Koto pentatonic plucks, Matchlock gunfire, Bow volleys, and Katana clashes!

class ShogunAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmTimer = null;
    this.bgmMode = null;
  }

  init() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.muted) {
      this.stopBgm();
    } else if (this.bgmMode) {
      const mode = this.bgmMode;
      this.bgmMode = null;
      this.startBgm(mode);
    }
    return this.muted;
  }

  // Deep Japanese Taiko Drum strike
  playTaiko(intensity = 0.8, pitch = 72) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(pitch * 1.7, now);
    osc.frequency.exponentialRampToValueAtTime(pitch, now + 0.08);
    osc.frequency.exponentialRampToValueAtTime(34, now + 0.55);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.38 * intensity, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.65);

    // Skin slap transient
    this._noiseBurst(0.045, 900, 0.12 * intensity);
  }

  // Horagai (法螺貝 - Japanese War Conch Shell Horn!)
  playHoragai() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const freqs = [220, 440, 659.25];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();

      osc.type = idx === 0 ? 'sawtooth' : 'triangle';
      osc.frequency.setValueAtTime(f * 0.92, now);
      osc.frequency.linearRampToValueAtTime(f, now + 0.35);
      osc.frequency.setValueAtTime(f, now + 1.1);
      osc.frequency.linearRampToValueAtTime(f * 0.96, now + 1.65);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(920, now);

      const amp = idx === 0 ? 0.14 : idx === 1 ? 0.08 : 0.04;
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(amp, now + 0.32);
      gain.gain.setValueAtTime(amp, now + 1.15);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.75);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 1.8);
    });
  }

  // Koto (箏) Japanese Yo/In Pentatonic Pluck
  playKotoNote(freq = 329.63, volume = 0.09) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc2.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, now);
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 1.1);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.4);

    osc.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.45);
    osc2.stop(now + 1.45);
  }

  // Matchlock Teppo Musket Volley Crack
  playMatchlock() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    this._noiseBurst(0.22, 1800, 0.24);
    this.playTaiko(0.35, 95);
  }

  // Bow Volley Whoosh
  playBowVolley(isFire = false) {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    this._noiseBurst(isFire ? 0.26 : 0.16, isFire ? 1500 : 2800, isFire ? 0.13 : 0.09, 'bandpass');
  }

  // Katana / Yari Steel Clash
  playSwordClash() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    [2150, 3180, 4220].forEach((f, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f + Math.random() * 180, now);
      gain.gain.setValueAtTime(0.035 / (i + 1), now);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.16);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    });
  }

  // War Cry / Ability Shout Effect
  playWarCry() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    this.playTaiko(0.95, 64);
    setTimeout(() => this.playTaiko(0.85, 82), 130);
  }

  // UI Wooden Clapper (Hyoshigi 拍子木 - iconic Shogun 2 UI click!)
  playHyoshigi() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(1420, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.055);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  _noiseBurst(duration, cutoff, amp, filterType = 'lowpass') {
    if (!this.ctx) return;
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (length * 0.42));
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.setValueAtTime(cutoff, this.ctx.currentTime);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  // Subtle ambient Japanese Hirajoshi Pentatonic motif (A, B, C, E, F)
  startBgm(mode = 'campaign') {
    if (this.bgmMode === mode && this.bgmTimer) return;
    this.stopBgm();
    this.bgmMode = mode;
    if (this.muted) return;

    const campaignScale = [220.0, 246.94, 261.63, 329.63, 349.23, 440.0, 493.88, 523.25];
    const battleScale = [146.83, 164.81, 174.61, 220.0, 233.08, 293.66];
    let step = 0;

    const tick = () => {
      if (this.muted || !this.bgmMode) return;
      if (mode === 'campaign') {
        if (step % 2 === 0 || Math.random() < 0.45) {
          const note = campaignScale[Math.floor(Math.random() * campaignScale.length)];
          this.playKotoNote(note, 0.045);
        }
        if (step % 8 === 0) {
          this.playTaiko(0.22, 62);
        }
      } else {
        // Battle Taiko cadence
        if (step % 4 === 0) this.playTaiko(0.32, 66);
        else if (step % 4 === 2 && Math.random() < 0.65) this.playTaiko(0.2, 82);
        if (step % 3 === 0 && Math.random() < 0.5) {
          const note = battleScale[Math.floor(Math.random() * battleScale.length)];
          this.playKotoNote(note, 0.035);
        }
      }
      step++;
    };

    this.bgmTimer = setInterval(tick, mode === 'campaign' ? 950 : 520);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}

export const audio = new ShogunAudio();

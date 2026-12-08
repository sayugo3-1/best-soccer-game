// Liga Kampung sounds: every sound is synthesised with WebAudio, so the game
// ships no audio files and makes no network request. Silent until the first
// gesture, and never throws when audio is unavailable (headless screenshots).
export class SoundKit {
  constructor() {
    this.context = null;
    this.muted = false;
  }

  /** Create the AudioContext on a user gesture; safe to call any time. */
  unlock() {
    if (this.context || typeof window === 'undefined') return;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;
      this.context = new AudioContextClass();
    } catch {
      this.context = null;
    }
  }

  /** Short low thump for a kick or a pass. */
  kick(hard) {
    this.tone({
      type: 'sine',
      from: hard ? 150 : 120,
      to: 55,
      duration: 0.09,
      gain: hard ? 0.5 : 0.3,
    });
  }

  /** Referee whistle: two blasts. */
  whistle(long) {
    if (!this.context) return;
    this.blast(0, long ? 0.5 : 0.28);
    if (long) this.blast(0.6, 0.5);
  }

  /** Crowd roar: filtered noise that swells and fades. */
  cheer() {
    if (!this.context || this.muted) return;
    try {
      const ctx = this.context;
      const length = Math.floor(ctx.sampleRate * 1.6);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        const swell = Math.min(1, i / (ctx.sampleRate * 0.15));
        const fade = 1 - i / length;
        data[i] = (Math.random() * 2 - 1) * swell * fade * 0.5;
      }
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      filter.Q.value = 0.6;
      const gain = ctx.createGain();
      gain.gain.value = 0.55;
      source.connect(filter).connect(gain).connect(ctx.destination);
      source.start();
    } catch {
      // Headless or blocked audio: the game plays on silently.
    }
  }

  /** One whistle blast starting `delay` seconds from now. */
  blast(delay, duration) {
    if (!this.context || this.muted) return;
    try {
      const ctx = this.context;
      const start = ctx.currentTime + delay;
      const oscillator = ctx.createOscillator();
      oscillator.type = 'square';
      oscillator.frequency.value = 2350;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(0.12, start + 0.02);
      gain.gain.setValueAtTime(0.12, start + duration - 0.05);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(gain).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.05);
    } catch {
      // Headless or blocked audio: the game plays on silently.
    }
  }

  /** A short pitched blip; `from` slides down to `to` over `duration` seconds. */
  tone({ type, from, to, duration, gain }) {
    if (!this.context || this.muted) return;
    try {
      const ctx = this.context;
      const start = ctx.currentTime;
      const oscillator = ctx.createOscillator();
      oscillator.type = type;
      oscillator.frequency.setValueAtTime(from, start);
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(20, to), start + duration);
      const envelope = ctx.createGain();
      envelope.gain.setValueAtTime(gain, start);
      envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
      oscillator.connect(envelope).connect(ctx.destination);
      oscillator.start(start);
      oscillator.stop(start + duration + 0.02);
    } catch {
      // Headless or blocked audio: the game plays on silently.
    }
  }
}

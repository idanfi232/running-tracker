import type { Lang } from '../i18n/strings';

export type AudioMode = 'silent' | 'chime' | 'voice';

/** Web Audio chime followed by a queued speechSynthesis utterance. */
class AudioAlerts {
  mode: AudioMode = (localStorage.getItem('rt.audioMode') as AudioMode) || 'voice';
  private ctx: AudioContext | null = null;

  setMode(m: AudioMode) {
    this.mode = m;
    try {
      localStorage.setItem('rt.audioMode', m);
    } catch {
      /* ignore */
    }
    if (m !== 'voice') this.cancelSpeech();
  }

  /** Call from a user gesture (Start button) so mobile browsers allow audio. */
  unlock() {
    try {
      this.ctx ??= new AudioContext();
      void this.ctx.resume();
      if ('speechSynthesis' in window) {
        const u = new SpeechSynthesisUtterance('');
        window.speechSynthesis.speak(u);
      }
    } catch {
      /* audio unavailable */
    }
  }

  chime() {
    const ctx = this.ctx;
    if (!ctx) return;
    const t0 = ctx.currentTime;
    [880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const s = t0 + i * 0.14;
      gain.gain.setValueAtTime(0.0001, s);
      gain.gain.exponentialRampToValueAtTime(0.35, s + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, s + 0.13);
      osc.connect(gain).connect(ctx.destination);
      osc.start(s);
      osc.stop(s + 0.14);
    });
  }

  /** Single short tone (used by the pre-run countdown). */
  beep(freq = 700, seconds = 0.14) {
    const ctx = this.ctx;
    if (!ctx || this.mode === 'silent') return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.0001, t0);
    gain.gain.exponentialRampToValueAtTime(0.4, t0 + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  announce(text: string | null, lang: Lang = 'en') {
    if (!text || this.mode === 'silent') return;
    this.chime();
    if (this.mode !== 'voice' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    // Keep the queue short so alerts never pile up behind stale ones.
    if (synth.pending) synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = lang === 'he' ? 'he-IL' : 'en-US';
    u.rate = 1.05;
    setTimeout(() => synth.speak(u), 320);
  }

  cancelSpeech() {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
  }
}

export const audio = new AudioAlerts();

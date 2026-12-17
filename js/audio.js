/**
 * 네온 서바이버 - Web Audio API 절차적 효과음 모듈 (외부 오디오 파일 불필요)
 */
(function (root) {
  let ctx = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function tone(freq, endFreq, duration, type, volume) {
    const c = ensureContext();
    if (!c) return;
    const now = c.currentTime;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }
    gain.gain.setValueAtTime(volume || 0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const Sound = {
    isMuted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    unlock() {
      ensureContext();
    },
    shoot() {
      tone(540, 260, 0.07, 'triangle', 0.05);
    },
    laser() {
      tone(880, 220, 0.16, 'sawtooth', 0.06);
    },
    lightning() {
      tone(1100, 320, 0.11, 'square', 0.045);
    },
    nova() {
      tone(210, 65, 0.24, 'sine', 0.09);
    },
    xp() {
      tone(660, 990, 0.06, 'sine', 0.045);
    },
    dash() {
      tone(320, 680, 0.12, 'triangle', 0.06);
    },
    hurt() {
      tone(170, 70, 0.18, 'sawtooth', 0.09);
    },
    levelUp() {
      tone(523, 523, 0.1, 'triangle', 0.08);
      setTimeout(() => tone(659, 659, 0.1, 'triangle', 0.08), 80);
      setTimeout(() => tone(784, 1046, 0.22, 'triangle', 0.09), 160);
    },
    boss() {
      tone(140, 80, 0.45, 'sawtooth', 0.1);
    },
  };

  root.GameAudio = Sound;
})(typeof globalThis !== 'undefined' ? globalThis : this);

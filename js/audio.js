/**
 * SOOP SURVIVOR - 부드러운 로우패스 필터 기반 Web Audio API 효과음 모듈
 *
 * 날카로운 톱니파/사각파 대신 따뜻한 사인/삼각파와 로우패스 필터,
 * 부드러운 어택(페이드인)·릴리즈 엔벨로프를 사용해 귀가 편안한 소리를 만듭니다.
 */
(function (root) {
  let ctx = null;
  let masterFilter = null;
  let masterGain = null;
  let muted = false;

  function ensureContext() {
    if (muted) return null;
    if (!ctx) {
      const AudioCtx = root.AudioContext || root.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();

      // 고주파 날카로움을 깎아주는 로우패스 필터 + 마스터 볼륨
      masterFilter = ctx.createBiquadFilter();
      masterFilter.type = 'lowpass';
      masterFilter.frequency.value = 1400;
      masterFilter.Q.value = 0.6;

      masterGain = ctx.createGain();
      masterGain.gain.value = 0.72;

      masterFilter.connect(masterGain);
      masterGain.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function softTone(freq, endFreq, duration, type, volume, delaySec = 0) {
    const c = ensureContext();
    if (!c) return;
    const start = c.currentTime + delaySec;
    const attack = Math.min(0.014, duration * 0.25);

    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, start);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), start + duration);
    }

    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.linearRampToValueAtTime(volume || 0.055, start + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

    osc.connect(gain);
    gain.connect(masterFilter);
    osc.start(start);
    osc.stop(start + duration + 0.02);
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
      // 부드러운 물방울/포근한 발사음
      softTone(390, 260, 0.08, 'sine', 0.045);
    },
    laser() {
      // 부드러운 저중음 빔 사운드
      softTone(460, 210, 0.17, 'triangle', 0.055);
      softTone(230, 150, 0.17, 'sine', 0.045);
    },
    lightning() {
      // 날카롭지 않은 따뜻한 차임 느낌의 번개
      softTone(580, 340, 0.12, 'triangle', 0.045);
    },
    nova() {
      // 묵직하고 둥근 파동음
      softTone(185, 78, 0.26, 'sine', 0.085);
    },
    xp() {
      // 마림바 느낌의 포근한 획득음
      softTone(523, 659, 0.075, 'sine', 0.04);
    },
    dash() {
      // 부드러운 바람 소리 느낌
      softTone(260, 420, 0.13, 'sine', 0.055);
    },
    hurt() {
      // 둔탁하지만 귀 아프지 않은 저음
      softTone(150, 82, 0.18, 'triangle', 0.075);
    },
    levelUp() {
      // 따뜻한 3화음 아르페지오 (C5 -> E5 -> G5)
      softTone(523.25, 523.25, 0.14, 'sine', 0.065, 0);
      softTone(659.25, 659.25, 0.15, 'sine', 0.065, 0.085);
      softTone(783.99, 783.99, 0.24, 'triangle', 0.07, 0.17);
    },
    boss() {
      // 웅장하지만 부드러운 저음 경고음
      softTone(165, 110, 0.35, 'triangle', 0.085, 0);
      softTone(123, 88, 0.42, 'sine', 0.085, 0.16);
    },
  };

  root.GameAudio = Sound;
})(typeof globalThis !== 'undefined' ? globalThis : this);

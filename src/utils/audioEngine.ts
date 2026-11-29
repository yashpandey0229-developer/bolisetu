// Web Audio API synthesizer, Mobile-Safe TTS wrapper, Haptic engine, and Noise-Filtering DSP

let sharedCtx: AudioContext | null = null;
let alarmInterval: number | null = null;
let activeUtteranceId = 0;
let ttsUnlocked = false;
let speakDelayTimer: number | null = null;
let speakWatchdogTimer: number | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

/**
 * Must be called synchronously inside a user tap/click handler on mobile browsers
 * (iOS Safari & Android Chrome) so delayed TTS & audio alerts after async fetch() are permitted.
 */
export function unlockMobileAudio(): void {
  getAudioContext();

  if (typeof window === 'undefined' || !('speechSynthesis' in window) || ttsUnlocked) {
    return;
  }

  try {
    const synth = window.speechSynthesis;
    // Trigger voice list population on Android Chrome
    synth.getVoices();
    const primer = new SpeechSynthesisUtterance(' ');
    primer.volume = 0;
    primer.rate = 10;
    synth.speak(primer);
    ttsUnlocked = true;
  } catch {
    // Ignore if blocked
  }
}

function playTone(
  freq: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.16,
  delaySec = 0
): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + durationSec + 0.02);
}

export function playTapCue(): void {
  playTone(540, 0.06, 'triangle', 0.1);
}

export function playMicOpenCue(): void {
  // Brief cue before microphone opens so it doesn't bleed into Android SpeechRecognition
  playTone(587.33, 0.07, 'sine', 0.12, 0);
}

export function playMicCloseCue(): void {
  playTone(520, 0.07, 'sine', 0.1, 0);
  playTone(392, 0.1, 'sine', 0.08, 0.06);
}

export function playAlertArmedCue(): void {
  playTone(523.25, 0.1, 'triangle', 0.15, 0);
  playTone(659.25, 0.1, 'triangle', 0.15, 0.09);
  playTone(1046.5, 0.22, 'triangle', 0.18, 0.18);
}

export function playWarningCue(): void {
  playTone(880, 0.14, 'sawtooth', 0.12, 0);
  playTone(880, 0.16, 'sawtooth', 0.12, 0.2);
}

export function playArrivalChime(): void {
  playTone(987.77, 0.16, 'triangle', 0.24, 0);
  playTone(1318.51, 0.2, 'triangle', 0.26, 0.16);
  playTone(1567.98, 0.28, 'triangle', 0.26, 0.34);
}

export function startWakeupAlarmLoop(): void {
  stopWakeupAlarmLoop();
  playArrivalChime();
  alarmInterval = window.setInterval(() => {
    playArrivalChime();
  }, 2400);
}

export function stopWakeupAlarmLoop(): void {
  if (alarmInterval !== null) {
    window.clearInterval(alarmInterval);
    alarmInterval = null;
  }
}

export type HapticKind = 'tap' | 'armed' | 'warning' | 'arrival';

export function triggerHaptic(kind: HapticKind, onVisualPulse?: (label: string) => void): void {
  const patterns: Record<HapticKind, { pattern: number[]; label: string }> = {
    tap: { pattern: [25], label: 'Short tap pulse (25ms)' },
    armed: { pattern: [60, 50, 120], label: 'Alert armed pulse (60-50-120ms)' },
    warning: { pattern: [180, 100, 180], label: '2-Stop warning buzz (180-100-180ms)' },
    arrival: { pattern: [450, 150, 450, 150, 750], label: 'Wake-up arrival vibration pattern!' }
  };

  const spec = patterns[kind];
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(spec.pattern);
    } catch {
      // Ignore on browsers blocking vibrate without gesture
    }
  }
  onVisualPulse?.(spec.label);
}

export function stopHaptic(): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(0);
    } catch {
      // Ignore
    }
  }
}

function pickBestMobileVoice(
  voices: SpeechSynthesisVoice[],
  lang: string
): { voice: SpeechSynthesisVoice | null; resolvedLang: string } {
  if (voices.length === 0) {
    return { voice: null, resolvedLang: lang };
  }

  const targetLower = lang.toLowerCase();
  const prefix = lang.split('-')[0].toLowerCase();

  const exact = voices.find((v) => v.lang.toLowerCase() === targetLower);
  if (exact) return { voice: exact, resolvedLang: exact.lang };

  const sameLang = voices.find((v) => v.lang.toLowerCase().startsWith(prefix));
  if (sameLang) return { voice: sameLang, resolvedLang: sameLang.lang };

  // On phones missing mr-IN voice pack, Hindi or Indian English speaks cleanly instead of muting
  if (targetLower === 'mr-in') {
    const hiVoice = voices.find((v) => v.lang.toLowerCase().startsWith('hi'));
    if (hiVoice) return { voice: hiVoice, resolvedLang: hiVoice.lang };
  }

  // For global languages (ja, fr, es, ar, etc.) if no local voice pack is installed, pass target lang directly
  if (!['en', 'hi', 'mr'].includes(prefix)) {
    return { voice: null, resolvedLang: lang };
  }

  const anyIndian = voices.find((v) => v.lang.toLowerCase().includes('in'));
  if (anyIndian) return { voice: anyIndian, resolvedLang: anyIndian.lang };

  const enFallback = voices.find((v) => v.lang.toLowerCase().startsWith('en'));
  if (enFallback) return { voice: enFallback, resolvedLang: enFallback.lang };

  return { voice: voices[0], resolvedLang: voices[0].lang };
}

export function speakText(
  text: string,
  lang = 'en-IN',
  callbacks?: { onStart?: () => void; onEnd?: () => void }
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    callbacks?.onEnd?.();
    return;
  }

  const synth = window.speechSynthesis;
  const myId = ++activeUtteranceId;

  if (speakDelayTimer !== null) {
    window.clearTimeout(speakDelayTimer);
    speakDelayTimer = null;
  }
  if (speakWatchdogTimer !== null) {
    window.clearTimeout(speakWatchdogTimer);
    speakWatchdogTimer = null;
  }

  const needsCancel = synth.speaking || synth.pending;
  if (needsCancel) {
    synth.cancel();
  }

  const runSpeak = () => {
    if (myId !== activeUtteranceId) return;

    try {
      if (synth.paused) synth.resume();
    } catch {
      // Ignore
    }

    const utterance = new SpeechSynthesisUtterance(text);
    const voices = synth.getVoices();
    const { voice, resolvedLang } = pickBestMobileVoice(voices, lang);

    utterance.lang = resolvedLang;
    if (voice) utterance.voice = voice;
    utterance.rate = 0.96;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      if (speakWatchdogTimer !== null) {
        window.clearTimeout(speakWatchdogTimer);
        speakWatchdogTimer = null;
      }
      if (myId === activeUtteranceId) callbacks?.onEnd?.();
    };

    utterance.onstart = () => {
      if (myId === activeUtteranceId) callbacks?.onStart?.();
    };
    utterance.onend = finish;
    utterance.onerror = finish;

    // Watchdog in case mobile Chrome drops onend
    speakWatchdogTimer = window.setTimeout(finish, 12000);

    try {
      synth.speak(utterance);
      // On some Android devices onstart isn't fired immediately
      callbacks?.onStart?.();
    } catch {
      finish();
    }
  };

  // Android Chrome silently drops utterances spoken synchronously after cancel()
  if (needsCancel) {
    speakDelayTimer = window.setTimeout(runSpeak, 80);
  } else {
    runSpeak();
  }
}

export function stopSpeaking(): void {
  activeUtteranceId++;
  if (speakDelayTimer !== null) {
    window.clearTimeout(speakDelayTimer);
    speakDelayTimer = null;
  }
  if (speakWatchdogTimer !== null) {
    window.clearTimeout(speakWatchdogTimer);
    speakWatchdogTimer = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
}

/**
 * Web Audio DSP Noise Filter Pipeline for standalone noise testing:
 * Mic -> HighPass (130Hz, strips engine rumble) -> LowPass (3800Hz, strips horn screech)
 * -> DynamicsCompressor -> AnalyserNode.
 * Note: Kept separate from SpeechRecognition on mobile so Android AudioRecord does not lock.
 */
export class TransitNoiseFilterMonitor {
  private stream: MediaStream | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private highPass: BiquadFilterNode | null = null;
  private lowPass: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private analyser: AnalyserNode | null = null;
  private rafId: number | null = null;

  async start(
    noiseSuppressionEnabled: boolean,
    onLevels: (rawLevel: number, filteredLevel: number) => void
  ): Promise<boolean> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      return false;
    }

    try {
      const ctx = getAudioContext();
      if (!ctx) return false;

      this.stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: noiseSuppressionEnabled,
          autoGainControl: true
        }
      });

      this.source = ctx.createMediaStreamSource(this.stream);
      this.highPass = ctx.createBiquadFilter();
      this.highPass.type = 'highpass';
      this.highPass.frequency.value = noiseSuppressionEnabled ? 130 : 20;

      this.lowPass = ctx.createBiquadFilter();
      this.lowPass.type = 'lowpass';
      this.lowPass.frequency.value = noiseSuppressionEnabled ? 3800 : 18000;

      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -24;
      this.compressor.ratio.value = 6;

      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 256;

      this.source
        .connect(this.highPass)
        .connect(this.lowPass)
        .connect(this.compressor)
        .connect(this.analyser);

      const data = new Uint8Array(this.analyser.frequencyBinCount);
      const tick = () => {
        if (!this.analyser) return;
        this.analyser.getByteFrequencyData(data);
        let speechSum = 0;
        let rumbleSum = 0;
        for (let i = 0; i < data.length; i++) {
          if (i < 4) rumbleSum += data[i];
          else if (i >= 4 && i < 36) speechSum += data[i];
        }
        const rawLevel = Math.min(100, Math.round((rumbleSum / 4 + speechSum / 32) / 2.5));
        const filteredLevel = Math.min(100, Math.round((speechSum / 32) * 1.15));
        onLevels(rawLevel, filteredLevel);
        this.rafId = window.requestAnimationFrame(tick);
      };
      tick();
      return true;
    } catch {
      return false;
    }
  }

  stop(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.source?.disconnect();
    this.highPass?.disconnect();
    this.lowPass?.disconnect();
    this.compressor?.disconnect();
    this.analyser?.disconnect();
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.source = null;
    this.analyser = null;
  }
}

export function playSimulatedTransitNoiseBurst(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  const now = ctx.currentTime;

  const rumble = ctx.createOscillator();
  const rumbleGain = ctx.createGain();
  rumble.type = 'sawtooth';
  rumble.frequency.setValueAtTime(75, now);
  rumbleGain.gain.setValueAtTime(0.08, now);
  rumbleGain.gain.exponentialRampToValueAtTime(0.001, now + 1.1);
  rumble.connect(rumbleGain).connect(ctx.destination);
  rumble.start(now);
  rumble.stop(now + 1.15);

  playTone(466, 0.18, 'square', 0.045, 0.25);
  playTone(466, 0.22, 'square', 0.045, 0.5);
}

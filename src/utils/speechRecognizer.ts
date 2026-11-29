import type { SupportedLanguage } from '../../shared/types.js';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onsoundstart: (() => void) | null;
  onspeechstart: (() => void) | null;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function isWebSpeechSupported(): boolean {
  return getSpeechCtor() !== null;
}

export interface RecognitionCallbacks {
  language: SupportedLanguage | string;
  onStart: () => void;
  onSpeechDetected?: () => void;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}

export class VoiceRecognizer {
  private recognition: SpeechRecognitionLike | null = null;
  private finalized = false;
  private latestInterim = '';

  start(callbacks: RecognitionCallbacks, overrideLang?: string): boolean {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      callbacks.onError(
        'Voice input is unavailable in this browser. Open in Chrome/Edge on Android or type/tap a phrase below.'
      );
      return false;
    }

    this.stop();
    this.finalized = false;
    this.latestInterim = '';

    const rec = new Ctor();
    this.recognition = rec;
    const requestedLang = overrideLang ?? (callbacks.language === 'auto' ? 'en-IN' : callbacks.language);
    rec.lang = requestedLang;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      callbacks.onStart();
    };

    rec.onsoundstart = () => {
      callbacks.onSpeechDetected?.();
    };

    rec.onspeechstart = () => {
      callbacks.onSpeechDetected?.();
    };

    rec.onresult = (event) => {
      callbacks.onSpeechDetected?.();
      let interim = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const text = res[0]?.transcript ?? '';
        if (res.isFinal) {
          finalText += ` ${text}`;
        } else {
          interim += ` ${text}`;
        }
      }

      if (interim.trim()) {
        this.latestInterim = interim.trim();
        callbacks.onInterim(this.latestInterim);
      }
      if (finalText.trim() && !this.finalized) {
        this.finalized = true;
        callbacks.onFinal(finalText.trim());
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'aborted') return;

      // Mobile phones missing mr-IN offline pack can fall back to hi-IN / en-IN automatically
      if (event.error === 'language-not-supported' && requestedLang !== 'en-IN') {
        const fallback = requestedLang === 'mr-IN' ? 'hi-IN' : 'en-IN';
        this.recognition = null;
        this.start(callbacks, fallback);
        return;
      }

      const messages: Record<string, string> = {
        'not-allowed':
          'Microphone permission denied. Tap the lock/mic icon in your browser address bar to allow microphone access.',
        'service-not-allowed':
          'Microphone service blocked by browser settings. Ensure Chrome microphone access is enabled.',
        'no-speech':
          'No voice detected. Tap the mic button and speak clearly right after the beep.',
        network:
          'Speech recognition service offline. Use the search box or quick voice chips below.',
        'audio-capture':
          'Phone microphone could not be opened. Close any other app using the mic and try again.'
      };
      callbacks.onError(messages[event.error] ?? `Voice input error: ${event.error}`);
    };

    rec.onend = () => {
      this.recognition = null;
      // On some Android Chrome versions, recognition ends with only interim transcript
      if (!this.finalized && this.latestInterim.trim()) {
        this.finalized = true;
        callbacks.onFinal(this.latestInterim.trim());
      }
      callbacks.onEnd();
    };

    try {
      rec.start();
      return true;
    } catch {
      callbacks.onError('Could not start microphone listener. Please tap again.');
      return false;
    }
  }

  stop(): void {
    if (this.recognition) {
      try {
        this.recognition.stop();
      } catch {
        // Ignore stop errors
      }
      this.recognition = null;
    }
  }
}

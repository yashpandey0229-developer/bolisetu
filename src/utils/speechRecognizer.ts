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
  language: SupportedLanguage;
  onStart: () => void;
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (reason: string) => void;
  onEnd: () => void;
}

export class VoiceRecognizer {
  private recognition: SpeechRecognitionLike | null = null;
  private finalized = false;

  start(callbacks: RecognitionCallbacks): boolean {
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      callbacks.onError('Web Speech Recognition is unavailable in this browser. Use the sample voice buttons or Chrome/Edge.');
      return false;
    }

    this.stop();
    this.finalized = false;

    const rec = new Ctor();
    this.recognition = rec;
    rec.lang = callbacks.language === 'auto' ? 'en-IN' : callbacks.language;
    rec.continuous = false;
    rec.interimResults = true;
    rec.maxAlternatives = 3;

    rec.onstart = () => {
      callbacks.onStart();
    };

    rec.onresult = (event) => {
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
        callbacks.onInterim(interim.trim());
      }
      if (finalText.trim() && !this.finalized) {
        this.finalized = true;
        callbacks.onFinal(finalText.trim());
      }
    };

    rec.onerror = (event) => {
      if (event.error === 'aborted') return;
      const messages: Record<string, string> = {
        'not-allowed': 'Microphone permission denied. Allow mic access or tap a sample voice phrase below.',
        'no-speech': 'No speech detected over transit noise. Tap mic and speak closer.',
        'network': 'Browser speech service unavailable offline. Use quick voice phrases or check connection.',
        'audio-capture': 'No microphone hardware found. Use the Voice Simulator phrases below.'
      };
      callbacks.onError(messages[event.error] ?? `Speech recognition error: ${event.error}`);
    };

    rec.onend = () => {
      this.recognition = null;
      callbacks.onEnd();
    };

    try {
      rec.start();
      return true;
    } catch {
      callbacks.onError('Could not start microphone listener.');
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

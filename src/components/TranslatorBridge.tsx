import { ArrowLeftRight, Languages, Mic, MicOff, Volume2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { TranslateResponse } from '../../shared/types.js';
import {
  playMicCloseCue,
  playMicOpenCue,
  playTapCue,
  speakText,
  stopSpeaking,
  triggerHaptic,
  unlockMobileAudio
} from '../utils/audioEngine.js';
import { isWebSpeechSupported, VoiceRecognizer } from '../utils/speechRecognizer.js';

interface LanguageItem {
  code: string;
  name: string;
  nativeName: string;
  region: 'India' | 'Global';
}

const FALLBACK_LANGUAGES: LanguageItem[] = [
  { code: 'en-IN', name: 'English', nativeName: 'English', region: 'India' },
  { code: 'hi-IN', name: 'Hindi', nativeName: 'हिन्दी', region: 'India' },
  { code: 'mr-IN', name: 'Marathi', nativeName: 'मराठी', region: 'India' },
  { code: 'ta-IN', name: 'Tamil', nativeName: 'தமிழ்', region: 'India' },
  { code: 'te-IN', name: 'Telugu', nativeName: 'తెలుగు', region: 'India' },
  { code: 'kn-IN', name: 'Kannada', nativeName: 'ಕನ್ನಡ', region: 'India' },
  { code: 'bn-IN', name: 'Bengali', nativeName: 'বাংলা', region: 'India' },
  { code: 'gu-IN', name: 'Gujarati', nativeName: 'ગુજરાતી', region: 'India' },
  { code: 'ja-JP', name: 'Japanese', nativeName: '日本語', region: 'Global' },
  { code: 'fr-FR', name: 'French', nativeName: 'Français', region: 'Global' },
  { code: 'es-ES', name: 'Spanish', nativeName: 'Español', region: 'Global' },
  { code: 'de-DE', name: 'German', nativeName: 'Deutsch', region: 'Global' },
  { code: 'ar-SA', name: 'Arabic', nativeName: 'العربية', region: 'Global' },
  { code: 'ko-KR', name: 'Korean', nativeName: '한국어', region: 'Global' },
  { code: 'th-TH', name: 'Thai', nativeName: 'ไทย', region: 'Global' },
  { code: 'pt-PT', name: 'Portuguese', nativeName: 'Português', region: 'Global' }
];

const QUICK_COMMUTER_PHRASES = [
  'Stop here, please',
  'Please tell me when my stop arrives',
  'Does this go to the station?',
  'How much is the ticket?',
  'Where is the nearest bus stop?'
];

export function TranslatorBridge() {
  const [languages, setLanguages] = useState<LanguageItem[]>(FALLBACK_LANGUAGES);
  const [sourceLang, setSourceLang] = useState('en-IN');
  const [targetLang, setTargetLang] = useState('ta-IN');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [translating, setTranslating] = useState(false);
  const [interimText, setInterimText] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [result, setResult] = useState<TranslateResponse | null>(null);

  const recognizerRef = useRef<VoiceRecognizer | null>(null);

  useEffect(() => {
    fetch('/api/translate/languages')
      .then((r) => r.json())
      .then((d: { languages?: LanguageItem[] }) => {
        if (Array.isArray(d.languages) && d.languages.length > 0) {
          setLanguages(d.languages);
        }
      })
      .catch(() => {});

    return () => {
      recognizerRef.current?.stop();
    };
  }, []);

  const speakTranslation = useCallback((text: string, langCode: string) => {
    if (!text) return;
    speakText(text, langCode, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false)
    });
  }, []);

  const runTranslate = useCallback(
    async (text: string) => {
      const clean = text.trim();
      if (!clean) return;
      unlockMobileAudio();
      setErrorMsg(null);
      setTranslating(true);
      try {
        const res = await fetch('/api/translate', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            text: clean,
            sourceLang,
            targetLang
          })
        });
        const data = (await res.json()) as TranslateResponse;
        setResult(data);
        triggerHaptic('tap');
        speakTranslation(data.translatedText, targetLang);
      } catch {
        setErrorMsg('Could not translate right now. Check connection and try again.');
      } finally {
        setTranslating(false);
      }
    },
    [sourceLang, targetLang, speakTranslation]
  );

  const handleSwapLanguages = () => {
    unlockMobileAudio();
    playTapCue();
    setSourceLang(targetLang);
    setTargetLang(sourceLang);
    setResult(null);
  };

  const handleMicToggle = () => {
    unlockMobileAudio();
    if (listening) {
      playMicCloseCue();
      recognizerRef.current?.stop();
      setListening(false);
      return;
    }

    stopSpeaking();
    playMicOpenCue();
    triggerHaptic('tap');
    setErrorMsg(null);

    if (!recognizerRef.current) {
      recognizerRef.current = new VoiceRecognizer();
    }

    if (!isWebSpeechSupported()) {
      setErrorMsg('Voice mic unavailable in this browser. Type or tap a quick phrase below!');
      return;
    }

    setInterimText('');
    recognizerRef.current.start({
      language: sourceLang,
      onStart: () => setListening(true),
      onInterim: (t) => setInterimText(t),
      onFinal: (finalT) => {
        setListening(false);
        setInterimText('');
        void runTranslate(finalT);
      },
      onError: (msg) => {
        setListening(false);
        setErrorMsg(msg);
      },
      onEnd: () => {
        setListening(false);
      }
    });
  };

  const targetMeta = languages.find((l) => l.code === targetLang);

  return (
    <section className="translator-wrap">
      {/* Two-way Language Picker Card */}
      <div className="status-card" style={{ gap: 10 }}>
        <div className="status-header-row">
          <span className="alert-badge active">
            <Languages size={14} /> Two-Way Local Talk Bridge
          </span>
        </div>

        <div className="translator-lang-row">
          <label className="translator-select-group">
            <span>I Speak</span>
            <select
              className="route-select"
              value={sourceLang}
              onChange={(e) => {
                playTapCue();
                setSourceLang(e.target.value);
              }}
            >
              {languages.map((l) => (
                <option key={`src-${l.code}`} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </label>

          <button
            type="button"
            className="swap-lang-btn"
            onClick={handleSwapLanguages}
            aria-label="Swap languages for two-way conversation"
            title="Swap languages (let local person reply)"
          >
            <ArrowLeftRight size={18} />
          </button>

          <label className="translator-select-group">
            <span>Local Speaks</span>
            <select
              className="route-select"
              value={targetLang}
              onChange={(e) => {
                playTapCue();
                setTargetLang(e.target.value);
              }}
            >
              {languages.map((l) => (
                <option key={`tgt-${l.code}`} value={l.code}>
                  {l.name} ({l.nativeName})
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {/* Massive Mic Stage for Voice-to-Local Speech */}
      <div className="mic-stage">
        <div className={`mic-ring-wrap ${listening ? 'listening' : ''}`}>
          <div className="mic-pulse-ring" />
          <div className="mic-pulse-ring delay" />

          <button
            type="button"
            className={`massive-mic-btn ${listening ? 'listening' : ''} ${speaking ? 'speaking' : ''}`}
            onClick={handleMicToggle}
            aria-label={listening ? 'Stop listening' : 'Speak to translate'}
          >
            {listening ? <MicOff size={56} strokeWidth={2.4} /> : <Mic size={58} strokeWidth={2.4} />}
            <span className="mic-btn-label">
              {listening
                ? 'Listening…'
                : translating
                  ? 'Translating…'
                  : speaking
                    ? 'Speaking…'
                    : 'Speak & Translate'}
            </span>
          </button>
        </div>

        <p className="mic-hint">
          Speak in {languages.find((l) => l.code === sourceLang)?.name ?? 'your language'} — BoliSetu speaks it aloud in{' '}
          <strong>{targetMeta?.name ?? targetLang}</strong>. Tap ⇄ to let a local reply!
        </p>

        {interimText && (
          <div className="dialogue-box">
            <span className="dialogue-tag user">Listening</span>
            <p className="dialogue-text">&ldquo;{interimText}&rdquo;</p>
          </div>
        )}

        {errorMsg && (
          <div className="haptic-toast" style={{ width: '100%' }}>
            {errorMsg}
          </div>
        )}

        {result && (
          <div className="dialogue-box" aria-live="polite" style={{ borderColor: '#ffb703' }}>
            <div className="dialogue-row">
              <span className="dialogue-tag user">You Said</span>
              <p className="dialogue-text" style={{ fontSize: '0.92rem', color: '#cbd5e1' }}>
                {result.sourceText}
              </p>
            </div>

            <div className="dialogue-row" style={{ marginTop: 4 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <span className="dialogue-tag">{targetMeta?.name ?? result.targetLang} (Show or Play)</span>
                <button
                  type="button"
                  className="voice-replay-btn"
                  onClick={() => {
                    unlockMobileAudio();
                    speakTranslation(result.translatedText, targetLang);
                  }}
                >
                  <Volume2 size={13} /> Speak Loudly
                </button>
              </div>
              <p className="translated-hero-text">{result.translatedText}</p>
              {result.pronunciation && (
                <p style={{ margin: '2px 0 0', fontSize: '0.86rem', color: '#fde68a' }}>
                  Pronounce: {result.pronunciation}
                </p>
              )}
            </div>
          </div>
        )}

        {/* Text fallback */}
        <form
          className="quick-voice-bar"
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualInput.trim()) return;
            const q = manualInput;
            setManualInput('');
            void runTranslate(q);
          }}
        >
          <input
            type="text"
            className="voice-text-input"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Or type anything to translate & speak…"
            aria-label="Text to translate"
          />
          <button type="submit" className="voice-send-btn" disabled={translating}>
            Translate
          </button>
        </form>

        {/* Instant Commuter Quick Phrases */}
        <div style={{ width: '100%' }}>
          <p className="sim-section-label">One-Tap Travel Phrases</p>
          <div className="chip-grid">
            {QUICK_COMMUTER_PHRASES.map((phrase) => (
              <button
                key={phrase}
                type="button"
                className="phrase-chip"
                onClick={() => void runTranslate(phrase)}
              >
                {phrase}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

import type { TranslateRequest, TranslateResponse } from '../../shared/types.js';

export interface LanguageOption {
  code: string; // BCP-47 speech/TTS code
  translateCode: string; // ISO 639-1 for translation API
  name: string;
  nativeName: string;
  region: 'India' | 'Global';
}

export const SUPPORTED_TRANSLATION_LANGUAGES: LanguageOption[] = [
  { code: 'en-IN', translateCode: 'en', name: 'English', nativeName: 'English', region: 'India' },
  { code: 'hi-IN', translateCode: 'hi', name: 'Hindi', nativeName: 'हिन्दी', region: 'India' },
  { code: 'mr-IN', translateCode: 'mr', name: 'Marathi', nativeName: 'मराठी', region: 'India' },
  { code: 'ta-IN', translateCode: 'ta', name: 'Tamil', nativeName: 'தமிழ்', region: 'India' },
  { code: 'te-IN', translateCode: 'te', name: 'Telugu', nativeName: 'తెలుగు', region: 'India' },
  { code: 'kn-IN', translateCode: 'kn', name: 'Kannada', nativeName: 'ಕನ್ನಡ', region: 'India' },
  { code: 'bn-IN', translateCode: 'bn', name: 'Bengali', nativeName: 'বাংলা', region: 'India' },
  { code: 'gu-IN', translateCode: 'gu', name: 'Gujarati', nativeName: 'ગુજરાતી', region: 'India' },
  { code: 'ja-JP', translateCode: 'ja', name: 'Japanese', nativeName: '日本語', region: 'Global' },
  { code: 'fr-FR', translateCode: 'fr', name: 'French', nativeName: 'Français', region: 'Global' },
  { code: 'es-ES', translateCode: 'es', name: 'Spanish', nativeName: 'Español', region: 'Global' },
  { code: 'de-DE', translateCode: 'de', name: 'German', nativeName: 'Deutsch', region: 'Global' },
  { code: 'ar-SA', translateCode: 'ar', name: 'Arabic', nativeName: 'العربية', region: 'Global' },
  { code: 'ko-KR', translateCode: 'ko', name: 'Korean', nativeName: '한국어', region: 'Global' },
  { code: 'th-TH', translateCode: 'th', name: 'Thai', nativeName: 'ไทย', region: 'Global' },
  { code: 'pt-PT', translateCode: 'pt', name: 'Portuguese', nativeName: 'Português', region: 'Global' }
];

// Built-in offline fallback phrasebook for critical commuter interactions if network drops
const OFFLINE_TRANSIT_PHRASES: Record<string, Record<string, { text: string; pron?: string }>> = {
  'stop here please': {
    hi: { text: 'कृपया यहीं रोक दीजिए।', pron: 'Kripaya yahin rok dijiye.' },
    mr: { text: 'कृपया इथे थांबवा.', pron: 'Kripaya ithe thambva.' },
    ta: { text: 'தயவுசெய்து இங்கே நிறுத்துங்கள்.', pron: 'Thayavuseithu inge nirutthungal.' },
    kn: { text: 'ದಯವಿಟ್ಟು ಇಲ್ಲಿ ನಿಲ್ಲಿಸಿ.', pron: 'Dayavittu illi nillisi.' },
    ja: { text: 'ここで止めてください。', pron: 'Koko de tomete kudasai.' },
    fr: { text: 'Arrêtez-vous ici, s’il vous plaît.' },
    es: { text: 'Pare aquí, por favor.' },
    de: { text: 'Bitte halten Sie hier.' },
    ar: { text: 'توقف هنا من فضلك.', pron: 'Tawaqqaf huna min fadlik.' }
  },
  'please tell me when my stop arrives': {
    hi: { text: 'मेरा स्टॉप आने पर कृपया बता दीजिए।', pron: 'Mera stop aane par kripaya bata dijiye.' },
    mr: { text: 'माझा स्टॉप आल्यावर कृपया सांगा.', pron: 'Majha stop aalyavar kripaya sanga.' },
    ta: { text: 'என் நிறுத்தம் வரும்போது சொல்லுங்கள்.', pron: 'En nirutham varumbothu sollungal.' },
    ja: { text: '私の停留所に着いたら教えてください。', pron: 'Watashi no teiryujo ni tsuitara oshiete kudasai.' },
    fr: { text: 'Dites-moi quand nous arrivons à mon arrêt, s’il vous plaît.' },
    es: { text: 'Por favor, avíseme cuando lleguemos a mi parada.' },
    de: { text: 'Bitte sagen Sie mir Bescheid, wenn meine Haltestelle kommt.' }
  },
  'how much is the ticket': {
    hi: { text: 'टिकट कितने का है?', pron: 'Ticket kitne ka hai?' },
    mr: { text: 'तिकीट किती रुपये आहे?', pron: 'Tikit kiti rupaye ahe?' },
    ta: { text: 'டிக்கெட் எவ்வளவு?', pron: 'Ticket evvalavu?' },
    ja: { text: '切符はいくらですか？', pron: 'Kippu wa ikura desu ka?' },
    fr: { text: 'Combien coûte le billet ?' },
    es: { text: '¿Cuánto cuesta el boleto?' },
    de: { text: 'Wie viel kostet die Fahrkarte?' }
  },
  'does this go to the station': {
    hi: { text: 'क्या यह गाड़ी स्टेशन जाती है?', pron: 'Kya yeh gadi station jaati hai?' },
    mr: { text: 'ही गाडी स्टेशनला जाते का?', pron: 'Hi gadi station-la jate ka?' },
    ja: { text: 'これは駅に行きますか？', pron: 'Kore wa eki ni ikimasu ka?' },
    fr: { text: 'Est-ce que cela va à la gare ?' },
    es: { text: '¿Esto va a la estación?' },
    de: { text: 'Fährt das zum Bahnhof?' }
  }
};

function toIsoCode(bcp47: string): string {
  if (!bcp47 || bcp47 === 'auto') return 'auto';
  return bcp47.split('-')[0].toLowerCase();
}

function lookupOfflinePhrase(text: string, targetIso: string): { text: string; pron?: string } | null {
  const norm = text.toLowerCase().replace(/[?.!,]/g, '').trim();
  const entry = OFFLINE_TRANSIT_PHRASES[norm];
  if (!entry) return null;
  return entry[targetIso] ?? null;
}

export async function translateText(req: TranslateRequest): Promise<TranslateResponse> {
  const text = req.text.trim();
  const sourceIso = toIsoCode(req.sourceLang);
  const targetIso = toIsoCode(req.targetLang);

  if (!text) {
    return {
      sourceText: '',
      translatedText: '',
      detectedSourceLang: sourceIso,
      targetLang: req.targetLang,
      provider: 'offline-phrasebook'
    };
  }

  if (sourceIso !== 'auto' && sourceIso === targetIso) {
    return {
      sourceText: text,
      translatedText: text,
      detectedSourceLang: sourceIso,
      targetLang: req.targetLang,
      provider: 'offline-phrasebook'
    };
  }

  // 1. Keyless Google Translate GTX endpoint (returns translation + romanized pronunciation)
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const url = new URL('https://translate.googleapis.com/translate_a/single');
    url.searchParams.set('client', 'gtx');
    url.searchParams.set('sl', sourceIso);
    url.searchParams.set('tl', targetIso);
    url.searchParams.append('dt', 't');
    url.searchParams.append('dt', 'rm');
    url.searchParams.set('q', text);

    const res = await fetch(url.toString(), { signal: controller.signal });
    if (res.ok) {
      const json = (await res.json()) as unknown[];
      const sentences = Array.isArray(json[0]) ? (json[0] as unknown[][]) : [];
      const translatedParts: string[] = [];
      const pronParts: string[] = [];

      for (const seg of sentences) {
        if (typeof seg[0] === 'string') translatedParts.push(seg[0]);
        if (typeof seg[2] === 'string' && seg[2].trim()) pronParts.push(seg[2].trim());
      }

      const translatedText = translatedParts.join('').trim();
      if (translatedText) {
        return {
          sourceText: text,
          translatedText,
          pronunciation: pronParts.join(' ').trim() || undefined,
          detectedSourceLang: typeof json[2] === 'string' ? json[2] : sourceIso,
          targetLang: req.targetLang,
          provider: 'google-gtx'
        };
      }
    }
  } catch {
    // Fall through to MyMemory / offline phrasebook
  } finally {
    clearTimeout(timer);
  }

  // 2. Fallback: MyMemory free translation API (requires explicit source ISO)
  if (sourceIso !== 'auto') {
    const mmController = new AbortController();
    const mmTimer = setTimeout(() => mmController.abort(), 4000);
    try {
      const mmUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=${sourceIso}|${targetIso}`;
      const mmRes = await fetch(mmUrl, { signal: mmController.signal });
      if (mmRes.ok) {
        const mmData = (await mmRes.json()) as {
          responseData?: { translatedText?: string };
        };
        const out = mmData.responseData?.translatedText?.trim();
        if (out) {
          return {
            sourceText: text,
            translatedText: out,
            detectedSourceLang: sourceIso,
            targetLang: req.targetLang,
            provider: 'mymemory'
          };
        }
      }
    } catch {
      // Fall through to offline phrasebook
    } finally {
      clearTimeout(mmTimer);
    }
  }

  // 3. Offline phrasebook guarantee
  const offline = lookupOfflinePhrase(text, targetIso);
  if (offline) {
    return {
      sourceText: text,
      translatedText: offline.text,
      pronunciation: offline.pron,
      detectedSourceLang: sourceIso,
      targetLang: req.targetLang,
      provider: 'offline-phrasebook'
    };
  }

  return {
    sourceText: text,
    translatedText: text,
    detectedSourceLang: sourceIso,
    targetLang: req.targetLang,
    provider: 'offline-phrasebook'
  };
}

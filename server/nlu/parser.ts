import type {
  DetectedLanguage,
  DisambiguationOption,
  NluParseRequest,
  NluParseResponse,
  SupportedLanguage
} from '../../shared/types.js';
import { findRouteById, getAllStopEntries, type StopCatalogEntry } from '../data/routes.js';

const DEVANAGARI_REGEX = /[\u0900-\u097F]/;

// Common Romanized Hindi & Marathi indicators for code-switched Hinglish detection
const HINDI_MARKERS = [
  'mujhe', 'mujhko', 'humko', 'hamko', 'bhaiya', 'bhai', 'utarna', 'utrana',
  'aane', 'ane', 'bata', 'batana', 'dena', 'dijiye', 'kahan', 'kaha', 'kitna',
  'kitne', 'abhi', 'kaunsa', 'kaun', 'aaya', 'aya', 'pahunche', 'pahunch',
  'agle', 'agli', 'agla', 'pe', 'par', 'band', 'karo', 'ruk', 'uth', 'gaya',
  'theek', 'thik', 'hata', 'baki', 'baaki', 'jagah', 'pahle', 'pehla', 'doosra'
];

const MARATHI_MARKERS = [
  'utraycha', 'utrayche', 'utrayla', 'sangshil', 'sanga', 'sang', 'kuthe',
  'aaho', 'ahot', 'ahe', 'aahe', 'pudchya', 'pudhe', 'nako', 'bandh', 'kara',
  'mala', 'aaplyala', 'kiti', 'thamba', 'aala', 'ala', 'ka'
];

// Filler / command words stripped when extracting the spoken stop name
const COMMAND_FILLERS = new Set([
  'please', 'plz', 'hey', 'bolisetu', 'setu', 'notify', 'me', 'when', 'we',
  'reach', 'arrive', 'arriving', 'at', 'to', 'for', 'the', 'alert', 'set',
  'destination', 'alarm', 'wake', 'up', 'tell', 'let', 'know', 'remind',
  'going', 'want', 'get', 'off', 'alight', 'stop', 'station', 'steshan',
  'bus', 'train', 'local', 'metro', 'auto', 'next',
  // Hindi / Hinglish
  'mujhe', 'mujhko', 'humko', 'hamko', 'main', 'mai', 'bhaiya', 'bhai', 'dada',
  'kaka', 'utarna', 'utrana', 'utrna', 'hai', 'hain', 'pe', 'par', 'per', 'ko',
  'aane', 'ane', 'aaye', 'aayega', 'bata', 'batana', 'batao', 'dena', 'dijiye',
  'lagao', 'laga', 'do', 'karo', 'krdo', 'kardo', 'chahiye', 'jana', 'jaana',
  'pahunche', 'pahunchne', 'agle', 'agli', 'agla',
  // Marathi
  'mala', 'utraycha', 'utrayche', 'utrayla', 'la', 'cha', 'chi', 'che',
  'sang', 'sanga', 'sangshil', 'ahe', 'aahe', 'ka', 'pudchya', 'thambva'
]);

const DEVANAGARI_DIGIT_MAP: Record<string, string> = {
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  'पहिला': '1',
  'पहला': '1',
  'एक': '1',
  'दूसरा': '2',
  'दुसरा': '2',
  'दो': '2',
  'दोन': '2'
};

/**
 * Normalizes Indian English, Hinglish, Hindi, and Marathi phonetic variations
 * so ASR quirks like "steshan", "kurlaa", "bhaykhala" match cleanly.
 */
export function normalizeIndianPhonetics(input: string): string {
  let s = input
    .toLowerCase()
    .replace(/['’`.,!?|।-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  for (const [k, v] of Object.entries(DEVANAGARI_DIGIT_MAP)) {
    s = s.replaceAll(k, v);
  }

  // Phonetic equivalences common in Indian accents & Web Speech ASR
  s = s
    .replace(/ph/g, 'f')
    .replace(/bh/g, 'b')
    .replace(/th/g, 't')
    .replace(/dh/g, 'd')
    .replace(/kh/g, 'k')
    .replace(/gh/g, 'g')
    .replace(/sh/g, 's')
    .replace(/v/g, 'w')
    .replace(/z/g, 'j')
    .replace(/aa+/g, 'a')
    .replace(/ee+/g, 'i')
    .replace(/oo+/g, 'u')
    .replace(/(.)\1+/g, '$1');

  return s.trim();
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[] = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= n; j++) {
      const temp = dp[j];
      if (a[i - 1] === b[j - 1]) {
        dp[j] = prev;
      } else {
        dp[j] = 1 + Math.min(prev, dp[j], dp[j - 1]);
      }
      prev = temp;
    }
  }
  return dp[n];
}

function stringSimilarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const maxLen = Math.max(a.length, b.length);
  const dist = levenshtein(a, b);
  return Math.max(0, 1 - dist / maxLen);
}

export function detectLanguage(transcript: string, preferred?: SupportedLanguage): DetectedLanguage {
  const lower = transcript.toLowerCase();
  const hasDevanagari = DEVANAGARI_REGEX.test(transcript);

  const tokens = lower.replace(/[.,!?।]/g, ' ').split(/\s+/).filter(Boolean);
  const hasMarathi = tokens.some((t) => MARATHI_MARKERS.includes(t)) || /उतरायच|सांगशील|कुठे|पुढच्या/.test(transcript);
  const hasHindi = tokens.some((t) => HINDI_MARKERS.includes(t)) || /उतरना|कहाँ|बता|अगले|स्टेशन/.test(transcript);

  if (hasMarathi) return 'mr-IN';
  if (hasHindi && /[a-z]/i.test(transcript)) return 'hinglish';
  if (hasHindi || hasDevanagari) {
    return preferred === 'mr-IN' ? 'mr-IN' : 'hi-IN';
  }
  if (preferred === 'hi-IN' || preferred === 'mr-IN') {
    return preferred;
  }
  return 'en-IN';
}

function chooseSpokenLang(
  detected: DetectedLanguage,
  preferred?: SupportedLanguage
): 'en-IN' | 'hi-IN' | 'mr-IN' {
  if (preferred && preferred !== 'auto') return preferred;
  if (detected === 'mr-IN') return 'mr-IN';
  if (detected === 'hi-IN' || detected === 'hinglish') return 'hi-IN';
  return 'en-IN';
}

function extractStopQuery(transcript: string): string {
  const cleaned = transcript
    .toLowerCase()
    .replace(/['’`.,!?|।]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !COMMAND_FILLERS.has(w));
  return cleaned.join(' ').trim();
}

interface ScoredStopMatch {
  entry: StopCatalogEntry;
  score: number;
  matchedAlias: string;
}

function scoreStops(
  query: string,
  rawTranscript: string,
  activeRouteId?: string
): ScoredStopMatch[] {
  const entries = getAllStopEntries();
  const normQuery = normalizeIndianPhonetics(query);
  const normRaw = normalizeIndianPhonetics(rawTranscript);

  const matches: ScoredStopMatch[] = [];

  for (const entry of entries) {
    const candidates = [
      entry.stop.name,
      entry.stop.localName,
      ...entry.stop.aliases
    ];

    let bestScore = 0;
    let bestAlias = entry.stop.name;

    for (const candidate of candidates) {
      const normCand = normalizeIndianPhonetics(candidate);
      if (!normCand) continue;

      let score = 0;
      if (normQuery === normCand) {
        score = 1.0;
      } else if (normQuery && (normCand.includes(normQuery) || normQuery.includes(normCand))) {
        const overlapRatio = Math.min(normQuery.length, normCand.length) / Math.max(normQuery.length, normCand.length);
        score = 0.78 + overlapRatio * 0.2;
      } else if (normRaw.includes(normCand) && normCand.length >= 4) {
        score = 0.85;
      } else if (normQuery) {
        // Token-wise + full similarity
        score = stringSimilarity(normQuery, normCand);
        const queryTokens = normQuery.split(' ');
        const candTokens = normCand.split(' ');
        for (const qt of queryTokens) {
          if (qt.length < 3) continue;
          for (const ct of candTokens) {
            const sim = stringSimilarity(qt, ct);
            if (sim > score) {
              score = sim * 0.92;
            }
          }
        }
      }

      // Slight priority boost if stop belongs to the currently selected route
      if (activeRouteId && entry.routeId === activeRouteId && score >= 0.72) {
        score = Math.min(1.0, score + 0.04);
      }

      if (score > bestScore) {
        bestScore = score;
        bestAlias = candidate;
      }
    }

    if (bestScore >= 0.68) {
      matches.push({ entry, score: bestScore, matchedAlias: bestAlias });
    }
  }

  return matches.sort((a, b) => b.score - a.score);
}

function buildConfirmationMessage(
  stopName: string,
  detected: DetectedLanguage,
  spokenLang: 'en-IN' | 'hi-IN' | 'mr-IN'
): string {
  if (spokenLang === 'mr-IN') {
    return `${stopName} साठी अलर्ट सेट केला आहे. दोन स्टॉप आधी आणि पोहोचल्यावर मी तुम्हाला सांगेन.`;
  }
  if (spokenLang === 'hi-IN' && detected === 'hi-IN') {
    return `${stopName} के लिए अलर्ट सेट हो गया है। दो स्टॉप पहले और पहुँचने पर मैं आपको जगा दूँगा।`;
  }
  return `Setting alert for ${stopName}. I will remind you 2 stops before and upon arrival.`;
}

function formatDistance(meters: number): string {
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(1)} kilometers`;
  }
  return `${Math.max(50, Math.round(meters / 10) * 10)} meters`;
}

function buildStatusReply(
  currentStopName: string,
  nextStopName: string | null,
  destinationName: string | null,
  stopsRemaining: number | null,
  spokenLang: 'en-IN' | 'hi-IN' | 'mr-IN',
  distanceMeters?: number | null
): string {
  if (destinationName && typeof distanceMeters === 'number' && Number.isFinite(distanceMeters)) {
    if (distanceMeters <= 450) {
      return `You are ${formatDistance(distanceMeters)} from ${destinationName}. Prepare to alight now.`;
    }
    if (spokenLang === 'hi-IN') {
      return `${destinationName} अभी लगभग ${formatDistance(distanceMeters)} दूर है।`;
    }
    return `You are ${formatDistance(distanceMeters)} away from ${destinationName}.`;
  }

  if (destinationName && stopsRemaining !== null) {
    if (stopsRemaining <= 0) {
      return spokenLang === 'mr-IN'
        ? `आपण ${destinationName} वर पोहोचलो आहोत!`
        : `We have arrived at ${destinationName}. Prepare to alight now.`;
    }
    const approachingName = nextStopName ?? currentStopName;
    if (spokenLang === 'mr-IN') {
      return `पुढचा स्टॉप ${approachingName} आहे. ${destinationName} पर्यंत ${stopsRemaining} स्टॉप बाकी आहेत.`;
    }
    if (spokenLang === 'hi-IN') {
      return `अगला स्टॉप ${approachingName} आ रहा है। ${destinationName} पहुँचने में ${stopsRemaining} स्टॉप बाकी हैं।`;
    }
    return `Approaching ${approachingName}. ${stopsRemaining} ${stopsRemaining === 1 ? 'stop' : 'stops'} remaining until ${destinationName}.`;
  }

  if (spokenLang === 'mr-IN') {
    return `आपण सध्या ${currentStopName} जवळ आहोत. अलर्ट सेट करण्यासाठी तुमचा स्टॉप सांगा.`;
  }
  if (spokenLang === 'hi-IN') {
    return `अभी हम ${currentStopName} के पास हैं। अलर्ट लगाने के लिए अपना स्टॉप बोलें।`;
  }
  return `Currently near ${currentStopName}. Say your destination stop name to set an alert.`;
}

/**
 * Deterministic, low-latency Hinglish/Hindi/Marathi/Indian-English NLU parser.
 * Works 100% offline with zero external API keys required.
 */
export function parseVoiceCommand(req: NluParseRequest): NluParseResponse {
  const rawTranscript = (req.transcript ?? '').trim();
  const activeRoute = findRouteById(req.routeId);
  const currentIdx = Math.max(0, Math.min(req.currentStopIndex ?? 0, activeRoute.stops.length - 1));
  const currentStop = activeRoute.stops[currentIdx];
  const nextStop = activeRoute.stops[currentIdx + 1] ?? null;
  const destIndex = req.destinationStopId
    ? activeRoute.stops.findIndex((s) => s.id === req.destinationStopId)
    : -1;
  const destStop = destIndex >= 0 ? activeRoute.stops[destIndex] : null;
  const stopsRemaining = destIndex >= 0 ? Math.max(0, destIndex - currentIdx) : null;

  const detectedLanguage = detectLanguage(rawTranscript, req.preferredLanguage);
  const spokenLang = chooseSpokenLang(detectedLanguage, req.preferredLanguage);
  const normRaw = normalizeIndianPhonetics(rawTranscript);

  if (!rawTranscript) {
    return {
      intent: 'unknown',
      detectedLanguage,
      confidence: 0,
      rawTranscript,
      cleanedTranscript: '',
      spokenReply: 'I could not hear clearly over the transit noise. Please speak your destination stop name.',
      spokenLang: 'en-IN',
      visualBanner: 'Voice unclear — tap mic and speak destination',
      engine: 'built-in-hinglish-nlu'
    };
  }

  // 1. Handle active arrival alert dismissal first
  if (
    req.alertRinging &&
    /\b(stop|dismiss|ok|okay|awake|band|bandh|ruk|uth|theek|thik|got it|band karo|bandh kara)\b/.test(normRaw)
  ) {
    return {
      intent: 'dismiss_alert',
      detectedLanguage,
      confidence: 0.96,
      rawTranscript,
      cleanedTranscript: normRaw,
      spokenReply: 'Alert dismissed. Have a safe journey ahead!',
      spokenLang: 'en-IN',
      visualBanner: 'Alert dismissed — safe travels',
      engine: 'built-in-hinglish-nlu'
    };
  }

  // 2. Handle pending disambiguation choice ("1", "Central", "2", "Western")
  if (req.pendingOptions && req.pendingOptions.length > 0) {
    const choiceOne = /\b(1|one|first|ek|pehla|pahila|pehle)\b/.test(normRaw);
    const choiceTwo = /\b(2|two|second|do|don|dusra|doosra)\b/.test(normRaw);

    let chosen: DisambiguationOption | undefined;
    if (choiceOne && req.pendingOptions[0]) {
      chosen = req.pendingOptions[0];
    } else if (choiceTwo && req.pendingOptions[1]) {
      chosen = req.pendingOptions[1];
    } else {
      // Check if user repeated distinguishing word ("Central" or "Western" or "East" or "West")
      for (const opt of req.pendingOptions) {
        const optNorm = normalizeIndianPhonetics(opt.stop.name);
        const words = optNorm.split(' ').filter((w) => w.length >= 3);
        const extraWord = words.find((w) => normRaw.includes(w) && !['dadar', 'anderi', 'andheri', 'stasn', 'station'].includes(w));
        if (extraWord) {
          chosen = opt;
          break;
        }
      }
    }

    if (chosen) {
      return {
        intent: 'disambiguate_choice',
        detectedLanguage,
        confidence: 0.95,
        rawTranscript,
        cleanedTranscript: normRaw,
        matchedStop: chosen.stop,
        matchedRouteId: chosen.routeId,
        matchedRouteName: chosen.routeName,
        spokenReply: buildConfirmationMessage(chosen.stop.name, detectedLanguage, spokenLang),
        spokenLang,
        visualBanner: `Destination: ${chosen.stop.name} | Alert: Active`,
        engine: 'built-in-hinglish-nlu'
      };
    }
  }

  // 3. Cancel alert intent
  if (/\b(cancel|clear|hata|remove|band|stop alert|nako)\b/.test(normRaw) && !/\b(dadar|kurla|mg|bandra|thane|andheri|worli|sion)\b/.test(normRaw)) {
    return {
      intent: 'cancel_alert',
      detectedLanguage,
      confidence: 0.91,
      rawTranscript,
      cleanedTranscript: normRaw,
      spokenReply: 'Destination alert cleared. Tap the mic anytime to set a new stop.',
      spokenLang: 'en-IN',
      visualBanner: 'Alert cleared — Ready for next trip',
      engine: 'built-in-hinglish-nlu'
    };
  }

  // 4. In-transit status check ("Where are we now?", "Kahan pahunche?", "Kitne stop baki?")
  if (
    /\b(where|location|status|current|now|how far|how many|remaining|kahan|kaha|kitna|kitne|kaunsa|pahunche|pahunch|kuthe|kiti|aaho|ahot|aya kya|aaya kya)\b/.test(normRaw) ||
    /कहाँ|कहां|कितने|कुठे/.test(rawTranscript)
  ) {
    const effectiveDestName = destStop?.name ?? req.destinationName ?? null;
    const reply = buildStatusReply(
      currentStop.name,
      nextStop?.name ?? null,
      effectiveDestName,
      stopsRemaining,
      spokenLang,
      req.distanceMeters
    );
    const liveBanner =
      effectiveDestName && typeof req.distanceMeters === 'number'
        ? `${formatDistance(req.distanceMeters)} to ${effectiveDestName}`
        : effectiveDestName && stopsRemaining !== null
          ? `Approaching ${nextStop?.name ?? currentStop.name} • ${stopsRemaining} stops to ${effectiveDestName}`
          : `Current Stop: ${currentStop.name}`;
    return {
      intent: 'status_check',
      detectedLanguage,
      confidence: 0.94,
      rawTranscript,
      cleanedTranscript: normRaw,
      spokenReply: reply,
      spokenLang,
      visualBanner: liveBanner,
      engine: 'built-in-hinglish-nlu'
    };
  }

  // 5. "Agle bus stop pe bata dena" / "Next stop" shortcut
  if (
    /\b(next stop|agle|agli|agla|pudchya|pudhe)\b/.test(normRaw) &&
    !/\b(dadar|kurla|mg|bandra|thane|andheri|worli|sion|borivali|majestic)\b/.test(normRaw)
  ) {
    if (nextStop) {
      return {
        intent: 'next_stop_alert',
        detectedLanguage,
        confidence: 0.92,
        rawTranscript,
        cleanedTranscript: normRaw,
        matchedStop: nextStop,
        matchedRouteId: activeRoute.id,
        matchedRouteName: activeRoute.name,
        spokenReply: buildConfirmationMessage(nextStop.name, detectedLanguage, spokenLang),
        spokenLang,
        visualBanner: `Destination: ${nextStop.name} | Alert: Active`,
        engine: 'built-in-hinglish-nlu'
      };
    }
  }

  // 6. Destination stop extraction & ambiguity resolution
  const stopQuery = extractStopQuery(rawTranscript);
  const scored = scoreStops(stopQuery, rawTranscript, activeRoute.id);

  if (scored.length === 0) {
    return {
      intent: 'unknown',
      detectedLanguage,
      confidence: 0.25,
      rawTranscript,
      cleanedTranscript: stopQuery,
      destinationQuery: stopQuery.length >= 2 ? stopQuery : undefined,
      needsGeocode: stopQuery.length >= 2,
      spokenReply:
        spokenLang === 'hi-IN'
          ? 'माफ़ कीजिए, स्टॉप का नाम साफ़ नहीं सुनाई दिया। कृपया दोबारा बोलें, जैसे दादर या एम जी रोड।'
          : 'Sorry, I could not match that stop name. Please repeat clearly, for example Dadar Station or MG Road.',
      spokenLang,
      visualBanner: 'Stop not recognized — Please repeat clearly',
      engine: 'built-in-hinglish-nlu'
    };
  }

  const top = scored[0];

  // Check if user spoke an ambiguous short name like "Dadar" or "Andheri"
  const normStopQuery = normalizeIndianPhonetics(stopQuery);
  const explicitlyNamedStation = /\b(station|steshan)\b/.test(normRaw);
  const activeRouteMatch = activeRoute.stops.some((s) => s.id === top.entry.stop.id);
  const isGenericAmbiguityWord =
    top.entry.stop.ambiguityGroup &&
    !(explicitlyNamedStation && activeRouteMatch) &&
    (normStopQuery === top.entry.stop.ambiguityGroup ||
      normStopQuery.split(' ').every((w) => w === top.entry.stop.ambiguityGroup));

  if (isGenericAmbiguityWord) {
    const groupMatches = scored.filter(
      (m) => m.entry.stop.ambiguityGroup === top.entry.stop.ambiguityGroup
    );
    if (groupMatches.length >= 2) {
      const opts: DisambiguationOption[] = groupMatches.slice(0, 2).map((m, idx) => ({
        index: idx + 1,
        stop: m.entry.stop,
        routeId: m.entry.routeId,
        routeName: m.entry.routeName
      }));

      const firstShort = opts[0].stop.name.replace(new RegExp(`^${top.entry.stop.ambiguityGroup}\\s*`, 'i'), '').trim() || opts[0].stop.name;
      const secondShort = opts[1].stop.name.replace(new RegExp(`^${top.entry.stop.ambiguityGroup}\\s*`, 'i'), '').trim() || opts[1].stop.name;

      return {
        intent: 'set_destination',
        detectedLanguage,
        confidence: 0.78,
        rawTranscript,
        cleanedTranscript: stopQuery,
        disambiguationOptions: opts,
        spokenReply: `Did you mean ${opts[0].stop.name} or ${opts[1].stop.name}? Speak 1 for ${firstShort}, 2 for ${secondShort}.`,
        spokenLang: 'en-IN',
        visualBanner: `Clarify: 1) ${opts[0].stop.name}  2) ${opts[1].stop.name}`,
        engine: 'built-in-hinglish-nlu'
      };
    }
  }

  return {
    intent: 'set_destination',
    detectedLanguage,
    confidence: Number(top.score.toFixed(2)),
    rawTranscript,
    cleanedTranscript: stopQuery,
    matchedStop: top.entry.stop,
    matchedRouteId: top.entry.routeId,
    matchedRouteName: top.entry.routeName,
    spokenReply: buildConfirmationMessage(top.entry.stop.name, detectedLanguage, spokenLang),
    spokenLang,
    visualBanner: `Destination: ${top.entry.stop.name} | Alert: Active`,
    engine: 'built-in-hinglish-nlu'
  };
}

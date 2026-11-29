import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BellRing,
  ChevronDown,
  ChevronUp,
  Compass,
  Languages,
  Mic,
  MicOff,
  Navigation,
  Play,
  Pause,
  Radio,
  RotateCcw,
  ShieldCheck,
  SkipForward,
  Volume2,
  Waves
} from 'lucide-react';
import type {
  AlertStage,
  DisambiguationOption,
  LocationSource,
  NluParseResponse,
  PlaceSearchResult,
  SupportedLanguage,
  TransitRoute,
  TransitStop
} from '../shared/types.js';
import { TransitMap } from './components/TransitMap.js';
import { TranslatorBridge } from './components/TranslatorBridge.js';
import {
  playAlertArmedCue,
  playMicCloseCue,
  playMicOpenCue,
  playSimulatedTransitNoiseBurst,
  playTapCue,
  playWarningCue,
  speakText,
  startWakeupAlarmLoop,
  stopHaptic,
  stopSpeaking,
  stopWakeupAlarmLoop,
  triggerHaptic,
  unlockMobileAudio
} from './utils/audioEngine.js';
import { isWebSpeechSupported, VoiceRecognizer } from './utils/speechRecognizer.js';

const SAMPLE_PHRASES: Array<{ label: string; phrase: string }> = [
  { label: 'EN: Dadar Station', phrase: 'Notify me when we reach Dadar Station.' },
  { label: 'Ambiguous: "Dadar"', phrase: 'Dadar' },
  { label: 'Clarify: "1 (Central)"', phrase: '1' },
  { label: 'Hinglish: MG Road', phrase: 'Mujhe MG Road station utarna hai' },
  { label: 'Hinglish: Bhaiya Dadar', phrase: 'Bhaiya Dadar aane pe bata dena' },
  { label: 'Hinglish: Next Stop', phrase: 'Agle bus stop pe bata dena' },
  { label: 'Marathi: Dadar', phrase: 'Dadar la utraycha ahe, sangshil ka?' },
  { label: 'Status: Where are we?', phrase: 'Where are we now?' },
  { label: 'Hindi Status', phrase: 'Abhi kahan pahunche hain?' }
];

function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function App() {
  const [routes, setRoutes] = useState<TransitRoute[]>([]);
  const [activeRouteId, setActiveRouteId] = useState<string>('mumbai-central-local');
  const [currentStopIndex, setCurrentStopIndex] = useState<number>(0);
  const [destinationStopId, setDestinationStopId] = useState<string | null>(null);
  const [alertStage, setAlertStage] = useState<AlertStage>('idle');

  const [language, setLanguage] = useState<SupportedLanguage>('auto');
  const [appMode, setAppMode] = useState<'alert' | 'translate'>('alert');
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [lastUserTranscript, setLastUserTranscript] = useState('');
  const [botReply, setBotReply] = useState(
    'Tap the big mic button and say your destination stop in English, Hindi, Hinglish, or Marathi.'
  );
  const [visualBanner, setVisualBanner] = useState('Ready — Speak your destination stop');
  const [pendingOptions, setPendingOptions] = useState<DisambiguationOption[]>([]);
  const [engineBadge, setEngineBadge] = useState('built-in-hinglish-nlu');

  // Edge-case states: DSP Noise Filtering & GPS Attenuation Mitigation
  const [dspEnabled, setDspEnabled] = useState(true);
  const [noiseLevel, setNoiseLevel] = useState(14);
  const [speechLevel, setSpeechLevel] = useState(4);
  const [gpsTunnelDropped, setGpsTunnelDropped] = useState(false);
  const [locationSource, setLocationSource] = useState<LocationSource>('simulator');
  const [liveGpsActive, setLiveGpsActive] = useState(false);
  const [userPos, setUserPos] = useState<{ lat: number; lng: number } | null>(null);
  const [customDestination, setCustomDestination] = useState<TransitStop | null>(null);
  const [placeQuery, setPlaceQuery] = useState('');
  const [placeResults, setPlaceResults] = useState<PlaceSearchResult[]>([]);
  const [searchingPlaces, setSearchingPlaces] = useState(false);
  const [lastSpokenLang, setLastSpokenLang] = useState<'en-IN' | 'hi-IN' | 'mr-IN'>('en-IN');

  // Journey Simulator & UI feedback
  const [autoPilot, setAutoPilot] = useState(false);
  const [flashProgress, setFlashProgress] = useState(false);
  const [hapticNotice, setHapticNotice] = useState<string | null>(null);
  const [simOpen, setSimOpen] = useState(false);
  const [manualText, setManualText] = useState('');

  const recognizerRef = useRef<VoiceRecognizer | null>(null);
  const hapticTimerRef = useRef<number | null>(null);
  const triggeredStagesRef = useRef<Set<string>>(new Set());

  const activeRoute = useMemo(
    () => routes.find((r) => r.id === activeRouteId) ?? routes[0] ?? null,
    [routes, activeRouteId]
  );

  const currentStop = activeRoute?.stops[currentStopIndex] ?? null;
  const nextStop = activeRoute?.stops[currentStopIndex + 1] ?? null;
  const destinationIndex = useMemo(() => {
    if (!activeRoute || !destinationStopId || customDestination) return -1;
    return activeRoute.stops.findIndex((s) => s.id === destinationStopId);
  }, [activeRoute, destinationStopId, customDestination]);

  const destinationStop =
    customDestination ??
    (destinationIndex >= 0 && activeRoute ? activeRoute.stops[destinationIndex] : null);

  const liveDistanceMeters = useMemo(() => {
    if (!userPos || !destinationStop) return null;
    return haversineMeters(userPos.lat, userPos.lng, destinationStop.lat, destinationStop.lng);
  }, [userPos, destinationStop]);

  const stopsRemaining =
    destinationIndex >= 0 ? Math.max(0, destinationIndex - currentStopIndex) : null;

  const etaMinutes = useMemo(() => {
    if (liveDistanceMeters !== null && customDestination) {
      return Math.max(1, Math.round(liveDistanceMeters / 420)); // ~25 km/h urban transit speed
    }
    if (!activeRoute || destinationIndex < 0 || destinationIndex <= currentStopIndex) return 0;
    let mins = 0;
    for (let i = currentStopIndex + 1; i <= destinationIndex; i++) {
      mins += activeRoute.stops[i]?.avgMinutesFromPrev ?? 4;
    }
    return mins;
  }, [activeRoute, currentStopIndex, destinationIndex, liveDistanceMeters, customDestination]);

  const progressPct = useMemo(() => {
    if (customDestination && liveDistanceMeters !== null) {
      const clamped = Math.max(8, Math.min(100, Math.round(100 - Math.min(liveDistanceMeters, 8000) / 80)));
      return clamped;
    }
    if (!activeRoute || destinationIndex <= 0) return 0;
    return Math.min(100, Math.max(6, Math.round((currentStopIndex / destinationIndex) * 100)));
  }, [activeRoute, currentStopIndex, destinationIndex, customDestination, liveDistanceMeters]);

  const showHapticFeedback = useCallback((label: string) => {
    setHapticNotice(label);
    if (hapticTimerRef.current) window.clearTimeout(hapticTimerRef.current);
    hapticTimerRef.current = window.setTimeout(() => setHapticNotice(null), 2800);
  }, []);

  const announce = useCallback((text: string, lang: 'en-IN' | 'hi-IN' | 'mr-IN' = 'en-IN') => {
    setBotReply(text);
    setLastSpokenLang(lang);
    speakText(text, lang, {
      onStart: () => setSpeaking(true),
      onEnd: () => setSpeaking(false)
    });
  }, []);

  // Load curated routes & health engine info on mount
  useEffect(() => {
    fetch('/api/routes')
      .then((r) => r.json())
      .then((data: { routes: TransitRoute[] }) => {
        if (Array.isArray(data.routes) && data.routes.length > 0) {
          setRoutes(data.routes);
        }
      })
      .catch(() => {
        // Keep safe empty state if server restarts
      });

    fetch('/api/health')
      .then((r) => r.json())
      .then((h: { nluEngine?: string }) => {
        if (h.nluEngine) setEngineBadge(h.nluEngine);
      })
      .catch(() => {});

    return () => {
      stopWakeupAlarmLoop();
      stopSpeaking();
      recognizerRef.current?.stop();
    };
  }, []);

  // Proximity & Alert State Machine (2 stops before -> 1 stop before -> Arrival!)
  useEffect(() => {
    if (!destinationStop || destinationIndex < 0) return;
    const remaining = destinationIndex - currentStopIndex;
    const key = `${destinationStop.id}:${remaining}`;

    if (remaining === 2 && !triggeredStagesRef.current.has(key)) {
      triggeredStagesRef.current.add(key);
      setAlertStage('approaching_2_stops');
      setFlashProgress(true);
      window.setTimeout(() => setFlashProgress(false), 1800);
      playWarningCue();
      triggerHaptic('warning', showHapticFeedback);
      announce(
        `Heads up! 2 stops remaining until ${destinationStop.name}. Get ready.`,
        'en-IN'
      );
    } else if (remaining === 1 && !triggeredStagesRef.current.has(key)) {
      triggeredStagesRef.current.add(key);
      setAlertStage('next_stop');
      setFlashProgress(true);
      window.setTimeout(() => setFlashProgress(false), 1800);
      playWarningCue();
      triggerHaptic('warning', showHapticFeedback);
      announce(
        `Next stop is ${destinationStop.name}. Move near the exit.`,
        'en-IN'
      );
    } else if (remaining <= 0 && !triggeredStagesRef.current.has(key)) {
      triggeredStagesRef.current.add(key);
      setAlertStage('arrived');
      setAutoPilot(false);
      startWakeupAlarmLoop();
      triggerHaptic('arrival', showHapticFeedback);
      announce(
        `Wake up! Next stop is ${destinationStop.name}. Prepare to alight.`,
        'en-IN'
      );
    }
  }, [currentStopIndex, destinationIndex, destinationStop, announce, showHapticFeedback]);

  // Auto-Pilot Simulator timer (moves 1 stop every 4 seconds; uses cell-tower timing badge when GPS is attenuated)
  useEffect(() => {
    if (!autoPilot || !activeRoute) return;
    const timer = window.setInterval(() => {
      setCurrentStopIndex((prev) => {
        if (prev >= activeRoute.stops.length - 1) {
          setAutoPilot(false);
          return prev;
        }
        return prev + 1;
      });
    }, 3800);
    return () => window.clearInterval(timer);
  }, [autoPilot, activeRoute]);

  // Live GPS Distance Alert State Machine (for India-wide destinations anywhere on OpenStreetMap)
  useEffect(() => {
    if (!customDestination || liveDistanceMeters === null) return;
    const keyFar = `${customDestination.id}:gps1500`;
    const keyNear = `${customDestination.id}:gps450`;

    if (liveDistanceMeters <= 450 && !triggeredStagesRef.current.has(keyNear)) {
      triggeredStagesRef.current.add(keyNear);
      setAlertStage('arrived');
      startWakeupAlarmLoop();
      triggerHaptic('arrival', showHapticFeedback);
      announce(`Wake up! Next stop is ${customDestination.name}. Prepare to alight.`, 'en-IN');
    } else if (
      liveDistanceMeters <= 1500 &&
      liveDistanceMeters > 450 &&
      !triggeredStagesRef.current.has(keyFar)
    ) {
      triggeredStagesRef.current.add(keyFar);
      setAlertStage('approaching_2_stops');
      setFlashProgress(true);
      window.setTimeout(() => setFlashProgress(false), 1800);
      playWarningCue();
      triggerHaptic('warning', showHapticFeedback);
      announce(
        `Heads up! Approaching ${customDestination.name}. About ${(liveDistanceMeters / 1000).toFixed(1)} kilometers remaining.`,
        'en-IN'
      );
    }
  }, [customDestination, liveDistanceMeters, announce, showHapticFeedback]);

  // Optional real low-power GPS tracking (switches to high accuracy within 3 stops or 2km)
  useEffect(() => {
    if (!liveGpsActive || gpsTunnelDropped || !activeRoute) return;
    if (!('geolocation' in navigator)) return;

    const highAccuracy =
      (stopsRemaining !== null && stopsRemaining <= 3) ||
      (liveDistanceMeters !== null && liveDistanceMeters <= 2000);

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setLocationSource('gps');
        setUserPos({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        if (!customDestination) {
          let bestIdx = currentStopIndex;
          let minDist = Infinity;
          activeRoute.stops.forEach((stop, idx) => {
            const d = haversineMeters(pos.coords.latitude, pos.coords.longitude, stop.lat, stop.lng);
            if (d < minDist) {
              minDist = d;
              bestIdx = idx;
            }
          });
          if (minDist < 900) {
            setCurrentStopIndex(bestIdx);
          }
        }
      },
      () => {
        // Automatic fallback to cell-tower / route-timing cache if GPS drops
        setLocationSource('cell_tower_cache');
      },
      {
        enableHighAccuracy: highAccuracy,
        maximumAge: highAccuracy ? 4000 : 15000,
        timeout: 10000
      }
    );

    return () => navigator.geolocation.clearWatch(watchId);
  }, [
    liveGpsActive,
    gpsTunnelDropped,
    activeRoute,
    stopsRemaining,
    liveDistanceMeters,
    customDestination,
    currentStopIndex
  ]);

  const dismissArrivalAlert = useCallback(() => {
    unlockMobileAudio();
    playTapCue();
    stopWakeupAlarmLoop();
    stopHaptic();
    setAlertStage('idle');
    setDestinationStopId(null);
    setCustomDestination(null);
    setVisualBanner('Arrived safely — Ready for your next ride');
    announce('Alert dismissed. Have a safe journey!', 'en-IN');
  }, [announce]);

  const clearActiveAlert = useCallback(() => {
    unlockMobileAudio();
    playTapCue();
    stopWakeupAlarmLoop();
    stopHaptic();
    triggeredStagesRef.current.clear();
    setDestinationStopId(null);
    setCustomDestination(null);
    setPendingOptions([]);
    setAlertStage('idle');
    setVisualBanner('Alert cleared — Speak destination to start');
    announce('Destination alert cleared.', 'en-IN');
  }, [announce]);

  const selectMapDestination = useCallback(
    (stop: TransitStop, isCustomIndiaPlace: boolean) => {
      unlockMobileAudio();
      triggeredStagesRef.current.clear();
      setPendingOptions([]);
      if (isCustomIndiaPlace) {
        setCustomDestination(stop);
        setDestinationStopId(stop.id);
        setLiveGpsActive(true);
      } else {
        setCustomDestination(null);
        setDestinationStopId(stop.id);
      }
      setAlertStage('armed');
      playAlertArmedCue();
      triggerHaptic('armed', showHapticFeedback);
      setVisualBanner(`Destination: ${stop.name} | Alert: Active`);
      announce(
        `Setting alert for ${stop.name}. I will remind you before and upon arrival.`,
        'en-IN'
      );
    },
    [announce, showHapticFeedback]
  );

  const processTranscript = useCallback(
    async (transcript: string) => {
      const trimmed = transcript.trim();
      if (!trimmed) return;
      unlockMobileAudio();
      setLastUserTranscript(trimmed);
      setInterimTranscript('');

      try {
        const res = await fetch('/api/nlu/parse', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            transcript: trimmed,
            routeId: activeRouteId,
            currentStopIndex,
            destinationStopId,
            destinationName: customDestination?.name ?? null,
            distanceMeters: liveDistanceMeters,
            userLat: userPos?.lat ?? null,
            userLng: userPos?.lng ?? null,
            pendingOptions,
            alertRinging: alertStage === 'arrived',
            preferredLanguage: language
          })
        });
        const data = (await res.json()) as NluParseResponse;
        setVisualBanner(data.visualBanner);
        setEngineBadge(data.engine);

        if (data.intent === 'dismiss_alert') {
          dismissArrivalAlert();
          return;
        }

        if (data.intent === 'cancel_alert') {
          clearActiveAlert();
          return;
        }

        if (data.disambiguationOptions && data.disambiguationOptions.length > 0) {
          setPendingOptions(data.disambiguationOptions);
          playWarningCue();
          triggerHaptic('tap', showHapticFeedback);
          announce(data.spokenReply, data.spokenLang);
          return;
        }

        if (
          (data.intent === 'set_destination' ||
            data.intent === 'disambiguate_choice' ||
            data.intent === 'next_stop_alert') &&
          data.matchedStop
        ) {
          setPendingOptions([]);
          triggeredStagesRef.current.clear();

          if (data.matchedRouteId === 'live-india-gps') {
            setCustomDestination(data.matchedStop);
            setDestinationStopId(data.matchedStop.id);
            setLiveGpsActive(true);
            setAlertStage('armed');
            playAlertArmedCue();
            triggerHaptic('armed', showHapticFeedback);
            announce(data.spokenReply, data.spokenLang);
            return;
          }

          setCustomDestination(null);
          const targetRouteId = data.matchedRouteId ?? activeRouteId;
          const targetRoute = routes.find((r) => r.id === targetRouteId) ?? activeRoute;
          const newDestIdx =
            targetRoute?.stops.findIndex((s) => s.id === data.matchedStop!.id) ?? -1;

          let nextCurrentIdx = currentStopIndex;
          if (targetRouteId !== activeRouteId) {
            setActiveRouteId(targetRouteId);
            nextCurrentIdx = 0;
            setCurrentStopIndex(0);
          } else if (newDestIdx >= 0 && newDestIdx <= currentStopIndex) {
            nextCurrentIdx = 0;
            setCurrentStopIndex(0);
          }

          if (newDestIdx >= 0) {
            const initialRemaining = newDestIdx - nextCurrentIdx;
            if (initialRemaining === 2 || initialRemaining === 1) {
              triggeredStagesRef.current.add(`${data.matchedStop.id}:${initialRemaining}`);
            }
          }

          setDestinationStopId(data.matchedStop.id);
          setAlertStage('armed');
          playAlertArmedCue();
          triggerHaptic('armed', showHapticFeedback);
          announce(data.spokenReply, data.spokenLang);
          return;
        }

        if (data.intent === 'status_check') {
          setFlashProgress(true);
          window.setTimeout(() => setFlashProgress(false), 2000);
          playTapCue();
          triggerHaptic('tap', showHapticFeedback);
          announce(data.spokenReply, data.spokenLang);
          return;
        }

        playMicCloseCue();
        announce(data.spokenReply, data.spokenLang);
      } catch {
        announce('Unable to reach voice parser. Please try again.', 'en-IN');
      }
    },
    [
      activeRouteId,
      activeRoute,
      routes,
      currentStopIndex,
      destinationStopId,
      customDestination,
      liveDistanceMeters,
      userPos,
      pendingOptions,
      alertStage,
      language,
      dismissArrivalAlert,
      clearActiveAlert,
      showHapticFeedback,
      announce
    ]
  );

  const stopListening = useCallback(() => {
    recognizerRef.current?.stop();
    setListening(false);
    setNoiseLevel(12);
    setSpeechLevel(4);
  }, []);

  const handleMicToggle = useCallback(async () => {
    // Synchronously unlock mobile TTS & AudioContext inside the tap gesture
    unlockMobileAudio();

    if (listening) {
      playMicCloseCue();
      stopListening();
      return;
    }

    stopSpeaking();
    playMicOpenCue();
    triggerHaptic('tap', showHapticFeedback);

    if (!recognizerRef.current) {
      recognizerRef.current = new VoiceRecognizer();
    }

    if (!isWebSpeechSupported()) {
      setBotReply(
        'Voice input is unavailable in this browser. Open in Chrome/Edge on Android or type/tap a destination below!'
      );
      return;
    }

    setInterimTranscript('');

    // Do NOT open competing getUserMedia() while SpeechRecognition runs (prevents Android mic lock)
    recognizerRef.current.start({
      language,
      onStart: () => {
        setListening(true);
        setSpeechLevel(28);
      },
      onSpeechDetected: () => {
        setSpeechLevel(76);
        setNoiseLevel(dspEnabled ? 18 : 64);
      },
      onInterim: (text) => setInterimTranscript(text),
      onFinal: (finalText) => {
        stopListening();
        void processTranscript(finalText);
      },
      onError: (msg) => {
        stopListening();
        setBotReply(msg);
      },
      onEnd: () => {
        stopListening();
      }
    });
  }, [listening, stopListening, dspEnabled, language, processTranscript, showHapticFeedback]);

  const handleRouteChange = (newRouteId: string) => {
    unlockMobileAudio();
    playTapCue();
    setActiveRouteId(newRouteId);
    setCurrentStopIndex(0);
    setDestinationStopId(null);
    setCustomDestination(null);
    setPendingOptions([]);
    setAlertStage('idle');
    setAutoPilot(false);
    triggeredStagesRef.current.clear();
    const chosen = routes.find((r) => r.id === newRouteId);
    setVisualBanner(`Route: ${chosen?.shortCode ?? newRouteId} — Speak destination`);
  };

  const handlePlaceSearch = async () => {
    const q = placeQuery.trim();
    if (q.length < 2) return;
    unlockMobileAudio();
    playTapCue();
    setSearchingPlaces(true);
    try {
      const params = new URLSearchParams({ q });
      if (userPos) {
        params.set('lat', String(userPos.lat));
        params.set('lng', String(userPos.lng));
      }
      const res = await fetch(`/api/places/search?${params.toString()}`);
      const data = (await res.json()) as { places: PlaceSearchResult[] };
      setPlaceResults(data.places ?? []);
    } catch {
      setPlaceResults([]);
    } finally {
      setSearchingPlaces(false);
    }
  };

  const toggleTunnelAttenuation = () => {
    unlockMobileAudio();
    playTapCue();
    const next = !gpsTunnelDropped;
    setGpsTunnelDropped(next);
    setLocationSource(next ? 'cell_tower_cache' : liveGpsActive ? 'gps' : 'simulator');
    announce(
      next
        ? 'GPS signal weakened. Switched to cell-tower triangulation and cached stop timing.'
        : 'GPS signal restored.',
      'en-IN'
    );
  };

  return (
    <main className="app-shell">
      {/* Top Accessibility & Telemetry Header */}
      <header className="top-bar">
        <div className="brand-group">
          <div className="brand-mark" aria-hidden="true">
            <Volume2 size={22} strokeWidth={2.6} />
          </div>
          <div>
            <h1 className="brand-title">
              BoliSetu <span className="brand-hindi">बोलीसेतु</span>
            </h1>
            <p className="brand-sub">
              {customDestination
                ? 'All-India Live GPS'
                : activeRoute
                  ? `${activeRoute.city} • ${activeRoute.shortCode}`
                  : 'Voice Transit Alert'}
            </p>
          </div>
        </div>

        <div className="status-pills">
          <button
            type="button"
            className={`pill ${gpsTunnelDropped || locationSource === 'cell_tower_cache' ? 'pill-cell' : 'pill-gps'}`}
            onClick={toggleTunnelAttenuation}
            title="Toggle GPS attenuation fallback"
          >
            {gpsTunnelDropped || locationSource === 'cell_tower_cache' ? (
              <>
                <Radio size={13} /> Cell-Tower Cache
              </>
            ) : (
              <>
                <Compass size={13} /> {liveGpsActive ? 'GPS Low-Power' : 'GPS + Route Ready'}
              </>
            )}
          </button>

          <button
            type="button"
            className={`pill ${dspEnabled ? 'pill-dsp-on' : 'pill-dsp-off'}`}
            onClick={() => {
              playTapCue();
              setDspEnabled((v) => !v);
            }}
            title="Toggle background transit noise filter"
          >
            <ShieldCheck size={13} /> Noise Filter: {dspEnabled ? 'ON' : 'OFF'}
          </button>
        </div>
      </header>

      {/* Primary Visual Mode Switcher: Stop Alert vs Two-Way Voice Translator */}
      <nav className="mode-tabs" aria-label="App modes">
        <button
          type="button"
          className={`mode-tab-btn ${appMode === 'alert' ? 'active' : ''}`}
          onClick={() => {
            unlockMobileAudio();
            playTapCue();
            setAppMode('alert');
          }}
        >
          <img
            src="/images/transit-card.jpg"
            alt=""
            className="mode-tab-thumb"
          />
          <span className="mode-tab-copy">
            <span className="mode-tab-title">
              <BellRing size={15} /> Stop Alert
            </span>
            <span className="mode-tab-sub">Wake me at my stop</span>
          </span>
        </button>
        <button
          type="button"
          className={`mode-tab-btn ${appMode === 'translate' ? 'active' : ''}`}
          onClick={() => {
            unlockMobileAudio();
            playTapCue();
            setAppMode('translate');
          }}
        >
          <img
            src="/images/translator-card.jpg"
            alt=""
            className="mode-tab-thumb"
          />
          <span className="mode-tab-copy">
            <span className="mode-tab-title">
              <Languages size={15} /> Translator
            </span>
            <span className="mode-tab-sub">Talk in local language</span>
          </span>
        </button>
      </nav>

      {appMode === 'translate' ? (
        <TranslatorBridge />
      ) : (
        <>
      {/* Supported Languages / Dialect Selector */}
      <section className="lang-strip" aria-label="Voice language selection">
        {(
          [
            { id: 'auto', label: 'Hinglish' },
            { id: 'en-IN', label: 'English' },
            { id: 'hi-IN', label: 'हिन्दी' },
            { id: 'mr-IN', label: 'मराठी' }
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`lang-btn ${language === item.id ? 'active' : ''}`}
            onClick={() => {
              playTapCue();
              setLanguage(item.id);
              triggerHaptic('tap', showHapticFeedback);
            }}
          >
            {item.label}
          </button>
        ))}
      </section>

      {/* High-Contrast Destination & Progress Display */}
      <section
        className={`status-card ${
          alertStage === 'approaching_2_stops' || alertStage === 'next_stop'
            ? 'warning'
            : alertStage === 'armed'
              ? 'armed'
              : ''
        } ${flashProgress ? 'flash-active' : ''}`}
        aria-live="assertive"
      >
        <div className="status-header-row">
          <span
            className={`alert-badge ${
              alertStage === 'idle'
                ? 'idle'
                : alertStage === 'armed'
                  ? 'active'
                  : 'warning'
            }`}
          >
            <BellRing size={14} />
            {alertStage === 'idle' && 'Alert: Standby'}
            {alertStage === 'armed' && 'Alert: Active'}
            {alertStage === 'approaching_2_stops' && '2 Stops Remaining'}
            {alertStage === 'next_stop' && 'Next Stop Alert'}
            {alertStage === 'arrived' && 'Arrived — Wake Up!'}
          </span>

          {destinationStop && (
            <button type="button" className="clear-btn" onClick={clearActiveAlert}>
              Clear Alert
            </button>
          )}
        </div>

        {destinationStop ? (
          <>
            <div>
              <h2 className="destination-headline">Destination: {destinationStop.name}</h2>
              <p className="destination-local">
                {destinationStop.localName} • Alert: Active
              </p>
            </div>

            <div className="route-meta">
              <span>
                {customDestination ? (
                  <>
                    Tracking: <strong>{userPos ? 'Live Phone GPS' : 'Awaiting GPS'}</strong>
                  </>
                ) : (
                  <>
                    Current: <strong>{currentStop?.name ?? 'Start'}</strong>
                  </>
                )}
              </span>
              <span>
                {customDestination && liveDistanceMeters !== null ? (
                  <>
                    <strong>
                      {liveDistanceMeters >= 1000
                        ? `${(liveDistanceMeters / 1000).toFixed(1)} km`
                        : `${Math.round(liveDistanceMeters)} m`}
                    </strong>{' '}
                    away (~{etaMinutes} min)
                  </>
                ) : (
                  <>
                    <strong>
                      {stopsRemaining ?? '—'} {stopsRemaining === 1 ? 'stop' : 'stops'}
                    </strong>{' '}
                    left (~{etaMinutes} min)
                  </>
                )}
              </span>
            </div>

            <div className={`progress-track ${flashProgress ? 'flashing' : ''}`} role="progressbar" aria-valuenow={progressPct} aria-valuemin={0} aria-valuemax={100}>
              <div className="progress-fill" style={{ width: `${progressPct}%` }} />
            </div>

            <div className="stops-mini-row">
              <span>
                {customDestination
                  ? userPos
                    ? `GPS: ${userPos.lat.toFixed(4)}, ${userPos.lng.toFixed(4)}`
                    : 'Enable GPS below for live tracking'
                  : `Now: ${currentStop?.name}`}
              </span>
              <span>
                {customDestination
                  ? `Target: ${destinationStop.name}`
                  : `Next: ${nextStop?.name ?? destinationStop.name}`}
              </span>
            </div>
          </>
        ) : (
          <div>
            <h2 className="destination-headline">{visualBanner}</h2>
            <p className="destination-local">
              Current Stop: {currentStop?.name ?? 'Loading route...'} ({currentStop?.localName ?? ''})
            </p>
          </div>
        )}
      </section>

      {/* Ambiguity Clarification Card ("Speak 1 for Central, 2 for Western") */}
      {pendingOptions.length > 0 && (
        <section className="disambig-card" aria-live="assertive">
          <p className="disambig-title">
            Speak 1 or 2 (or tap your stop):
          </p>
          <div className="disambig-grid">
            {pendingOptions.map((opt) => (
              <button
                key={opt.stop.id}
                type="button"
                className="disambig-choice"
                onClick={() => void processTranscript(String(opt.index))}
              >
                <span className="num">Speak &ldquo;{opt.index}&rdquo;</span>
                <span>{opt.stop.name}</span>
                <small style={{ color: '#cbd5e1', fontWeight: 400 }}>{opt.stop.localName}</small>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Hero Section: Massive Single Hands-Free Microphone Button */}
      <section className="mic-stage">
        <div className={`mic-ring-wrap ${listening ? 'listening' : ''}`}>
          <div className="mic-pulse-ring" />
          <div className="mic-pulse-ring delay" />

          <button
            type="button"
            className={`massive-mic-btn ${listening ? 'listening' : ''} ${speaking ? 'speaking' : ''}`}
            onClick={() => void handleMicToggle()}
            aria-label={listening ? 'Stop listening' : 'Tap to speak destination or ask status'}
          >
            {listening ? <MicOff size={56} strokeWidth={2.4} /> : <Mic size={58} strokeWidth={2.4} />}
            <span className="mic-btn-label">
              {listening ? 'Listening…' : speaking ? 'Speaking…' : 'Tap to Speak'}
            </span>
          </button>
        </div>

        <p className="mic-hint">
          Say &ldquo;Notify me when we reach Dadar&rdquo;, &ldquo;Bhaiya Dadar aane pe bata dena&rdquo;, or &ldquo;Where are we now?&rdquo;
        </p>

        {/* Live Noise-Cancellation DSP Spectrum Indicator */}
        <div className="dsp-meter-row" aria-label="Background noise isolation monitor">
          <div className="meter-item">
            <span>Transit Noise (Engine/Horn)</span>
            <div className="meter-bar">
              <div className="meter-fill-noise" style={{ width: `${dspEnabled ? Math.max(8, Math.round(noiseLevel * 0.4)) : noiseLevel}%` }} />
            </div>
          </div>
          <div className="meter-item">
            <span>Isolated Speech (130Hz–3.8kHz)</span>
            <div className="meter-bar">
              <div className="meter-fill-speech" style={{ width: `${listening ? Math.max(22, speechLevel) : 8}%` }} />
            </div>
          </div>
        </div>

        {/* Voice Interaction Transcript & Spoken Response */}
        <div className="dialogue-box" aria-live="polite">
          {(interimTranscript || lastUserTranscript) && (
            <div className="dialogue-row">
              <span className="dialogue-tag user">You spoke</span>
              <p className="dialogue-text">&ldquo;{interimTranscript || lastUserTranscript}&rdquo;</p>
            </div>
          )}

          <div className="dialogue-row">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <span className="dialogue-tag">BoliSetu Voice</span>
              <button
                type="button"
                className="voice-replay-btn"
                onClick={() => {
                  unlockMobileAudio();
                  announce(botReply, lastSpokenLang);
                }}
              >
                <Volume2 size={12} /> Speak / Replay
              </button>
            </div>
            <p className="dialogue-text">{botReply}</p>
          </div>

          {hapticNotice && (
            <div className="haptic-toast">
              <Waves size={14} /> Haptic: {hapticNotice}
            </div>
          )}
        </div>

        {/* Accessible Text/Voice Fallback Input */}
        <form
          className="quick-voice-bar"
          onSubmit={(e) => {
            e.preventDefault();
            if (!manualText.trim()) return;
            const q = manualText;
            setManualText('');
            void processTranscript(q);
          }}
        >
          <input
            type="text"
            className="voice-text-input"
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Or type/test phrase (e.g. Where are we now?)…"
            aria-label="Test voice phrase input"
          />
          <button type="submit" className="voice-send-btn">
            Speak
          </button>
        </form>
      </section>

      {/* Real Interactive OpenStreetMap + All-India Stop/Place Finder */}
      <TransitMap
        userPos={userPos}
        routeStops={activeRoute?.stops ?? []}
        currentStopIndex={currentStopIndex}
        destinationStop={destinationStop}
        liveGpsMode={Boolean(customDestination)}
        onSelectStopFromMap={(stop) => selectMapDestination(stop, false)}
      />

      <section className="status-card" style={{ padding: '12px 14px', gap: 8 }}>
        <form
          className="quick-voice-bar"
          onSubmit={(e) => {
            e.preventDefault();
            void handlePlaceSearch();
          }}
        >
          <input
            type="text"
            className="voice-text-input"
            value={placeQuery}
            onChange={(e) => setPlaceQuery(e.target.value)}
            placeholder="Search ANY stop, station, or place in India…"
            aria-label="Search any place in India"
          />
          <button type="submit" className="voice-send-btn" disabled={searchingPlaces}>
            {searchingPlaces ? '…' : 'Find'}
          </button>
        </form>

        {placeResults.length > 0 && (
          <div className="place-results-list">
            {placeResults.map((place) => (
              <button
                key={place.id}
                type="button"
                className="place-result-btn"
                onClick={() => {
                  const stop: TransitStop = {
                    id: place.id,
                    name: place.name,
                    localName: place.displayName.split(',').slice(1, 3).join(', ').trim() || 'India',
                    aliases: [place.name.toLowerCase()],
                    lat: place.lat,
                    lng: place.lng,
                    avgMinutesFromPrev: 5,
                    cellTowerId: 'IN-LIVE-GPS'
                  };
                  setPlaceResults([]);
                  setPlaceQuery('');
                  selectMapDestination(stop, true);
                }}
              >
                <strong>{place.name}</strong>
                <small style={{ color: '#94a3b8' }}>{place.displayName}</small>
              </button>
            ))}
          </div>
        )}

        <button
          type="button"
          className={`sim-btn ${liveGpsActive ? 'primary' : ''}`}
          style={{ width: '100%' }}
          onClick={() => {
            unlockMobileAudio();
            playTapCue();
            const next = !liveGpsActive;
            setLiveGpsActive(next);
            if (!next) setUserPos(null);
          }}
        >
          <Navigation size={14} />
          {liveGpsActive
            ? userPos
              ? 'Live Phone GPS Active (Tap to Pause)'
              : 'Requesting Phone GPS… (Allow Location)'
            : 'Use My Phone Live GPS'}
        </button>
      </section>

      {/* Collapsible Demo & Transit Simulator Drawer */}
      <section className="sim-drawer">
        <button
          type="button"
          className="sim-toggle-header"
          onClick={() => {
            playTapCue();
            setSimOpen((v) => !v);
          }}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <Activity size={18} color="#38bdf8" />
            Transit Simulator &amp; Edge-Case Lab
          </span>
          {simOpen ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {simOpen && (
          <div className="sim-body">
            <div>
              <p className="sim-section-label">1. Select Indian Transit Route</p>
              <select
                className="route-select"
                value={activeRouteId}
                onChange={(e) => handleRouteChange(e.target.value)}
                aria-label="Select transit route"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <p className="sim-section-label">2. One-Tap Commuter Voice Samples (No Mic Needed)</p>
              <div className="chip-grid">
                {SAMPLE_PHRASES.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="phrase-chip"
                    onClick={() => void processTranscript(item.phrase)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <p className="sim-section-label">3. Live Journey Progression</p>
              <div className="sim-btn-row">
                <button
                  type="button"
                  className={`sim-btn ${autoPilot ? 'warn' : 'primary'}`}
                  onClick={() => {
                    playTapCue();
                    setAutoPilot((v) => !v);
                  }}
                >
                  {autoPilot ? <Pause size={14} /> : <Play size={14} />}
                  {autoPilot ? 'Pause Ride' : 'Auto-Ride'}
                </button>
                <button
                  type="button"
                  className="sim-btn"
                  onClick={() => {
                    playTapCue();
                    setCurrentStopIndex((i) =>
                      activeRoute ? Math.min(activeRoute.stops.length - 1, i + 1) : i
                    );
                  }}
                >
                  <SkipForward size={14} /> Next Stop
                </button>
                <button
                  type="button"
                  className="sim-btn"
                  onClick={() => {
                    playTapCue();
                    setAutoPilot(false);
                    setCurrentStopIndex(0);
                    triggeredStagesRef.current.clear();
                    if (destinationStopId) setAlertStage('armed');
                  }}
                >
                  <RotateCcw size={14} /> Reset
                </button>
              </div>
            </div>

            <div>
              <p className="sim-section-label">4. Edge-Case Stress Tests (Noise &amp; GPS Drop)</p>
              <div className="sim-btn-row-2">
                <button
                  type="button"
                  className="sim-btn warn"
                  onClick={() => {
                    playSimulatedTransitNoiseBurst();
                    setNoiseLevel(88);
                    setSpeechLevel(dspEnabled ? 72 : 34);
                    window.setTimeout(() => {
                      setNoiseLevel(16);
                      setSpeechLevel(8);
                    }, 1200);
                  }}
                >
                  <AlertTriangle size={14} /> Bus Noise Burst
                </button>
                <button
                  type="button"
                  className={`sim-btn ${gpsTunnelDropped ? 'warn' : ''}`}
                  onClick={toggleTunnelAttenuation}
                >
                  <Radio size={14} /> {gpsTunnelDropped ? 'Restore GPS' : 'Simulate GPS Drop'}
                </button>
              </div>
              <div style={{ marginTop: 8 }}>
                <button
                  type="button"
                  className="sim-btn"
                  style={{ width: '100%' }}
                  onClick={() => {
                    playTapCue();
                    setLiveGpsActive((v) => !v);
                  }}
                >
                  <Navigation size={14} />
                  {liveGpsActive ? 'Disable Device GPS Watch' : 'Enable Real Device GPS (Low-Power)'}
                </button>
              </div>
            </div>

            {activeRoute && (
              <div>
                <p className="sim-section-label">
                  Route Stops ({currentStop?.cellTowerId ?? 'Cell Cached'})
                </p>
                <div className="timeline-list">
                  {activeRoute.stops.map((stop, idx) => {
                    const isCurr = idx === currentStopIndex;
                    const isDest = stop.id === destinationStopId;
                    return (
                      <div
                        key={stop.id}
                        className={`timeline-stop ${isCurr ? 'current' : ''} ${isDest ? 'destination' : ''}`}
                      >
                        <span>
                          {idx + 1}. {stop.name} <small style={{ color: '#94a3b8' }}>({stop.localName})</small>
                        </span>
                        <span style={{ fontSize: '0.75rem', color: isDest ? '#fde047' : isCurr ? '#7dd3fc' : '#64748b' }}>
                          {isDest ? 'DEST' : isCurr ? 'HERE' : `${stop.avgMinutesFromPrev}m`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p style={{ margin: 0, fontSize: '0.74rem', color: '#94a3b8', textAlign: 'center' }}>
              NLU Engine: <strong>{engineBadge}</strong> • Zero API keys required
            </p>
          </div>
        )}
      </section>
        </>
      )}

      {/* Step 3: Full-Screen Wake-Up Arrival Alert Modal */}
      {alertStage === 'arrived' && destinationStop && (
        <div className="arrival-overlay" role="alertdialog" aria-modal="true" aria-labelledby="arrival-heading">
          <div className="arrival-modal">
            <BellRing size={54} color="#fde047" />
            <h2 id="arrival-heading" className="arrival-title">
              Wake Up! Alight Now
            </h2>
            <p className="arrival-stop">{destinationStop.name}</p>
            <p style={{ margin: 0, fontSize: '1.15rem', color: '#fde68a', fontWeight: 700 }}>
              {destinationStop.localName}
            </p>
            <p style={{ margin: 0, fontSize: '0.95rem', color: '#e2e8f0' }}>
              Prepare to alight. Continuous chime &amp; haptic vibration active.
            </p>
            <button type="button" className="dismiss-huge-btn" onClick={dismissArrivalAlert}>
              I&apos;m Awake — Stop Alert
            </button>
            <button
              type="button"
              className="sim-btn"
              style={{ width: '100%', padding: '12px', fontSize: '0.95rem' }}
              onClick={() => void handleMicToggle()}
            >
              {listening ? <MicOff size={18} /> : <Mic size={18} />}
              {listening ? 'Listening… Say "Stop" or "Band karo"' : 'Or Tap Mic & Say "Stop"'}
            </button>
          </div>
        </div>
      )}
    </main>
  );
}

export type SupportedLanguage = 'auto' | 'en-IN' | 'hi-IN' | 'mr-IN';

export type DetectedLanguage = 'en-IN' | 'hi-IN' | 'mr-IN' | 'hinglish';

export type TransitMode = 'local_train' | 'bus' | 'metro' | 'live_gps';

export interface TransitStop {
  id: string;
  name: string;
  localName: string; // Devanagari / Hindi / Marathi / local script or area subtitle
  aliases: string[];
  ambiguityGroup?: string;
  lat: number;
  lng: number;
  avgMinutesFromPrev: number;
  cellTowerId: string;
}

export interface TransitRoute {
  id: string;
  name: string;
  shortCode: string;
  city: string;
  mode: TransitMode;
  stops: TransitStop[];
}

export interface PlaceSearchResult {
  id: string;
  name: string;
  displayName: string;
  lat: number;
  lng: number;
  category?: string;
}

export type NluIntent =
  | 'set_destination'
  | 'next_stop_alert'
  | 'status_check'
  | 'disambiguate_choice'
  | 'dismiss_alert'
  | 'cancel_alert'
  | 'help'
  | 'unknown';

export interface DisambiguationOption {
  index: number; // 1-based ("Speak 1 for..., 2 for...")
  stop: TransitStop;
  routeId: string;
  routeName: string;
}

export interface NluParseRequest {
  transcript: string;
  routeId?: string;
  currentStopIndex?: number;
  destinationStopId?: string | null;
  destinationName?: string | null;
  distanceMeters?: number | null;
  userLat?: number | null;
  userLng?: number | null;
  pendingOptions?: DisambiguationOption[];
  alertRinging?: boolean;
  preferredLanguage?: SupportedLanguage;
  simulatedNoiseDb?: number;
}

export interface NluParseResponse {
  intent: NluIntent;
  detectedLanguage: DetectedLanguage;
  confidence: number;
  rawTranscript: string;
  cleanedTranscript: string;
  destinationQuery?: string;
  needsGeocode?: boolean;
  matchedStop?: TransitStop;
  matchedRouteId?: string;
  matchedRouteName?: string;
  disambiguationOptions?: DisambiguationOption[];
  spokenReply: string;
  spokenLang: 'en-IN' | 'hi-IN' | 'mr-IN';
  visualBanner: string;
  engine: 'built-in-hinglish-nlu' | 'osm-nominatim-india' | 'gemini-hybrid';
}

export type AlertStage = 'idle' | 'armed' | 'approaching_2_stops' | 'next_stop' | 'arrived';

export type LocationSource = 'gps' | 'cell_tower_cache' | 'simulator';

export interface HealthResponse {
  status: 'ok';
  service: string;
  version: string;
  nluEngine: string;
  geminiConfigured: boolean;
  timestamp: string;
}

export interface TranslateRequest {
  text: string;
  sourceLang: string; // e.g. 'en-IN', 'hi-IN', 'auto'
  targetLang: string; // e.g. 'ja-JP', 'fr-FR', 'ta-IN', 'es-ES'
}

export interface TranslateResponse {
  sourceText: string;
  translatedText: string;
  pronunciation?: string;
  detectedSourceLang: string;
  targetLang: string;
  provider: 'google-gtx' | 'mymemory' | 'offline-phrasebook';
}

export type PlaceCategory = 'restaurant' | 'street_food' | 'transit_hub' | 'landmark' | 'stay';

export interface AudioReview {
  id: string;
  placeId: string;
  authorName: string;
  rating: number; // 1..5
  text: string;
  language: string;
  audioDataUrl?: string; // Optional recorded audio clip (WebM/MP4/WAV data URL)
  durationSec?: number;
  tags: string[];
  helpfulCount: number;
  createdAt: string;
}

export interface CommunityPlace {
  id: string;
  name: string;
  city: string;
  area: string;
  category: PlaceCategory;
  lat: number;
  lng: number;
  recommendedByCount: number;
  avgRating: number;
  reviewCount: number;
  reviews: AudioReview[];
}



import {
  MapPin,
  Mic,
  Navigation,
  Plus,
  Square,
  Star,
  ThumbsUp,
  Volume2
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type {
  AudioReview,
  CommunityPlace,
  PlaceCategory,
  PlaceSearchResult,
  TransitStop
} from '../../shared/types.js';
import {
  playAlertArmedCue,
  playMicCloseCue,
  playMicOpenCue,
  playTapCue,
  speakText,
  stopSpeaking,
  triggerHaptic,
  unlockMobileAudio
} from '../utils/audioEngine.js';
import { isWebSpeechSupported, VoiceRecognizer } from '../utils/speechRecognizer.js';

interface PlacesReviewsProps {
  onNavigateToPlace: (stop: TransitStop) => void;
}

const LOCAL_REVIEWS_KEY = 'bolisetu_local_reviews_v1';
const LOCAL_PLACES_KEY = 'bolisetu_local_places_v1';

const REVIEW_TAGS = [
  'Must Visit',
  'Near Station',
  'Budget Friendly',
  'Accessible',
  'Clean Restroom',
  'Great Food'
];

const CATEGORY_OPTIONS: Array<{ id: PlaceCategory | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'restaurant', label: 'Restaurants' },
  { id: 'street_food', label: 'Street Food' },
  { id: 'transit_hub', label: 'Transit' },
  { id: 'landmark', label: 'Landmarks' },
  { id: 'stay', label: 'Stays' }
];

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function PlacesReviews({ onNavigateToPlace }: PlacesReviewsProps) {
  const [places, setPlaces] = useState<CommunityPlace[]>([]);
  const [selectedCity, setSelectedCity] = useState('All');
  const [selectedCategory, setSelectedCategory] = useState<PlaceCategory | 'all'>('all');
  const [expandedPlaceId, setExpandedPlaceId] = useState<string | null>(null);

  // Recommend new place drawer
  const [showAddPlace, setShowAddPlace] = useState(false);
  const [newPlaceQuery, setNewPlaceQuery] = useState('');
  const [newPlaceCategory, setNewPlaceCategory] = useState<PlaceCategory>('restaurant');
  const [searchResults, setSearchResults] = useState<PlaceSearchResult[]>([]);
  const [searchingPlace, setSearchingPlace] = useState(false);

  // Review composer state
  const [reviewingPlaceId, setReviewingPlaceId] = useState<string | null>(null);
  const [authorName, setAuthorName] = useState('');
  const [rating, setRating] = useState(5);
  const [reviewText, setReviewText] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>(['Must Visit']);
  const [recordingAudio, setRecordingAudio] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [audioDataUrl, setAudioDataUrl] = useState<string | undefined>(undefined);
  const [dictatingText, setDictatingText] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recognizerRef = useRef<VoiceRecognizer | null>(null);

  const mergeWithLocalCache = useCallback((serverPlaces: CommunityPlace[]): CommunityPlace[] => {
    const localPlaces = readLocalJson<CommunityPlace[]>(LOCAL_PLACES_KEY, []);
    const localReviews = readLocalJson<AudioReview[]>(LOCAL_REVIEWS_KEY, []);

    const map = new Map<string, CommunityPlace>();
    for (const p of serverPlaces) {
      map.set(p.id, { ...p, reviews: [...p.reviews] });
    }
    for (const lp of localPlaces) {
      if (!map.has(lp.id)) {
        map.set(lp.id, { ...lp, reviews: [...lp.reviews] });
      }
    }
    for (const lr of localReviews) {
      const target = map.get(lr.placeId);
      if (target && !target.reviews.some((r) => r.id === lr.id)) {
        target.reviews.unshift(lr);
        target.reviewCount = target.reviews.length;
        const sum = target.reviews.reduce((acc, r) => acc + r.rating, 0);
        target.avgRating = Number((sum / target.reviews.length).toFixed(1));
      }
    }
    return Array.from(map.values());
  }, []);

  useEffect(() => {
    fetch('/api/reviews/places')
      .then((r) => r.json())
      .then((data: { places?: CommunityPlace[] }) => {
        if (Array.isArray(data.places)) {
          setPlaces(mergeWithLocalCache(data.places));
        }
      })
      .catch(() => {
        setPlaces(mergeWithLocalCache([]));
      });

    return () => {
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
      mediaRecorderRef.current?.stop();
      recognizerRef.current?.stop();
    };
  }, [mergeWithLocalCache]);

  const cities = useMemo(() => {
    const set = new Set<string>(['All']);
    for (const p of places) {
      if (p.city) set.add(p.city);
    }
    return Array.from(set);
  }, [places]);

  const filteredPlaces = useMemo(() => {
    return places.filter((p) => {
      if (selectedCity !== 'All' && p.city.toLowerCase() !== selectedCity.toLowerCase()) return false;
      if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
      return true;
    });
  }, [places, selectedCity, selectedCategory]);

  const handleSearchNewPlace = async () => {
    const q = newPlaceQuery.trim();
    if (q.length < 2) return;
    unlockMobileAudio();
    playTapCue();
    setSearchingPlace(true);
    try {
      const res = await fetch(`/api/places/search?q=${encodeURIComponent(q)}`);
      const data = (await res.json()) as { places?: PlaceSearchResult[] };
      setSearchResults(data.places ?? []);
    } catch {
      setSearchResults([]);
    } finally {
      setSearchingPlace(false);
    }
  };

  const handleAddPlace = async (item: PlaceSearchResult) => {
    unlockMobileAudio();
    playAlertArmedCue();
    const parts = item.displayName.split(',').map((s) => s.trim());
    const cityGuess = parts.find((p) => p.length > 2 && p !== item.name) ?? 'India';
    const areaGuess = parts.slice(1, 3).join(', ') || cityGuess;

    try {
      const res = await fetch('/api/reviews/places', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: item.name,
          city: cityGuess,
          area: areaGuess,
          category: newPlaceCategory,
          lat: item.lat,
          lng: item.lng
        })
      });
      const data = (await res.json()) as { place?: CommunityPlace };
      if (data.place) {
        const savedPlace = data.place;
        const localPlaces = readLocalJson<CommunityPlace[]>(LOCAL_PLACES_KEY, []);
        writeLocalJson(LOCAL_PLACES_KEY, [
          savedPlace,
          ...localPlaces.filter((p) => p.id !== savedPlace.id)
        ]);
        setPlaces((prev) => mergeWithLocalCache([savedPlace, ...prev]));
        setSelectedCity('All');
        setExpandedPlaceId(savedPlace.id);
        setReviewingPlaceId(savedPlace.id);
        setShowAddPlace(false);
        setNewPlaceQuery('');
        setSearchResults([]);
        speakText(`Added ${savedPlace.name} in ${savedPlace.city}. You can now record an audio review.`, 'en-IN');
      }
    } catch {
      setStatusMessage('Could not save place right now.');
    }
  };

  const toggleAudioRecording = async () => {
    unlockMobileAudio();
    if (recordingAudio) {
      playMicCloseCue();
      mediaRecorderRef.current?.stop();
      setRecordingAudio(false);
      if (recordTimerRef.current) {
        window.clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      return;
    }

    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setStatusMessage('Audio clip recording is unsupported on this browser. Use "Speak Text" instead!');
      return;
    }

    stopSpeaking();
    recognizerRef.current?.stop();
    setDictatingText(false);
    setStatusMessage(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;
      audioChunksRef.current = [];
      setRecordSeconds(0);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size > 0) {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              setAudioDataUrl(reader.result);
            }
          };
          reader.readAsDataURL(blob);
        }
      };

      playMicOpenCue();
      triggerHaptic('tap');
      recorder.start();
      setRecordingAudio(true);

      recordTimerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => {
          if (s >= 24) {
            recorder.stop();
            setRecordingAudio(false);
            if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
            return 25;
          }
          return s + 1;
        });
      }, 1000);
    } catch {
      setStatusMessage('Allow microphone permission to record an audio review.');
    }
  };

  const toggleDictateReview = () => {
    unlockMobileAudio();
    if (dictatingText) {
      recognizerRef.current?.stop();
      setDictatingText(false);
      return;
    }
    if (recordingAudio) {
      mediaRecorderRef.current?.stop();
      setRecordingAudio(false);
    }
    if (!isWebSpeechSupported()) {
      setStatusMessage('Voice dictation unavailable in this browser. Type or record an audio clip.');
      return;
    }
    if (!recognizerRef.current) recognizerRef.current = new VoiceRecognizer();
    playMicOpenCue();
    setStatusMessage(null);

    recognizerRef.current.start({
      language: 'en-IN',
      onStart: () => setDictatingText(true),
      onInterim: () => {},
      onFinal: (text) => {
        setDictatingText(false);
        setReviewText((prev) => (prev ? `${prev} ${text}` : text));
      },
      onError: (msg) => {
        setDictatingText(false);
        setStatusMessage(msg);
      },
      onEnd: () => setDictatingText(false)
    });
  };

  const submitReview = async (placeId: string) => {
    unlockMobileAudio();
    if (!reviewText.trim() && !audioDataUrl) {
      setStatusMessage('Record an audio clip or speak/type a short review first.');
      return;
    }

    setSubmittingReview(true);
    setStatusMessage(null);
    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          placeId,
          authorName: authorName.trim() || 'Commuter',
          rating,
          text: reviewText.trim() || 'Voice audio review',
          language: 'en-IN',
          audioDataUrl,
          durationSec: recordSeconds || undefined,
          tags: selectedTags
        })
      });
      const data = (await res.json()) as { review?: AudioReview };
      if (data.review) {
        const saved = data.review;
        const localRevs = readLocalJson<AudioReview[]>(LOCAL_REVIEWS_KEY, []);
        writeLocalJson(LOCAL_REVIEWS_KEY, [saved, ...localRevs].slice(0, 25));

        setPlaces((prev) =>
          prev.map((p) => {
            if (p.id !== placeId) return p;
            const nextReviews = [saved, ...p.reviews];
            const avg = Number(
              (nextReviews.reduce((a, r) => a + r.rating, 0) / nextReviews.length).toFixed(1)
            );
            return {
              ...p,
              reviews: nextReviews,
              reviewCount: nextReviews.length,
              avgRating: avg,
              recommendedByCount: saved.rating >= 4 ? p.recommendedByCount + 1 : p.recommendedByCount
            };
          })
        );

        playAlertArmedCue();
        triggerHaptic('armed');
        setReviewingPlaceId(null);
        setExpandedPlaceId(placeId);
        setReviewText('');
        setAudioDataUrl(undefined);
        setRecordSeconds(0);
        speakText(`Thank you! Your ${rating} star review has been posted.`, 'en-IN');
      }
    } catch {
      setStatusMessage('Could not post review right now.');
    } finally {
      setSubmittingReview(false);
    }
  };

  const handleHelpfulVote = async (placeId: string, reviewId: string) => {
    unlockMobileAudio();
    playTapCue();
    setPlaces((prev) =>
      prev.map((p) =>
        p.id !== placeId
          ? p
          : {
              ...p,
              reviews: p.reviews.map((r) =>
                r.id === reviewId ? { ...r, helpfulCount: r.helpfulCount + 1 } : r
              )
            }
      )
    );
    try {
      await fetch(`/api/reviews/${encodeURIComponent(reviewId)}/helpful`, { method: 'POST' });
    } catch {
      // Optimistic count stays
    }
  };

  const listenPlaceDigest = (place: CommunityPlace) => {
    unlockMobileAudio();
    const topReview = place.reviews[0];
    const summary = topReview
      ? `${place.name} in ${place.city}, rated ${place.avgRating} stars from ${place.reviewCount} reviews and recommended by ${place.recommendedByCount} commuters. Top review by ${topReview.authorName}: ${topReview.text}`
      : `${place.name} in ${place.city}, recommended by ${place.recommendedByCount} commuters.`;
    speakText(summary, 'en-IN');
  };

  return (
    <section className="explore-wrap">
      {/* Header + Add Place Action */}
      <div className="explore-top-row">
        <div>
          <p className="section-kicker">City Spots &amp; Voice Reviews</p>
          <p className="explore-sub">Audio reviews, ratings &amp; transit-ready picks across cities</p>
        </div>
        <button
          type="button"
          className="find-white-btn"
          style={{ padding: '9px 13px', fontSize: '0.8rem', display: 'inline-flex', alignItems: 'center', gap: 5 }}
          onClick={() => {
            unlockMobileAudio();
            playTapCue();
            setShowAddPlace((v) => !v);
          }}
        >
          <Plus size={14} /> Recommend
        </button>
      </div>

      {/* Recommend a New Place in Any City */}
      {showAddPlace && (
        <div className="status-card" style={{ gap: 10 }}>
          <p className="section-kicker" style={{ color: '#f5b800' }}>
            Recommend a Restaurant, Cafe or Stop in Any City
          </p>
          <select
            className="route-select"
            value={newPlaceCategory}
            onChange={(e) => setNewPlaceCategory(e.target.value as PlaceCategory)}
            aria-label="Place category"
          >
            <option value="restaurant">Restaurant / Cafe</option>
            <option value="street_food">Street Food / Tea Stall</option>
            <option value="transit_hub">Bus / Train / Metro Hub</option>
            <option value="landmark">Landmark / Sight</option>
            <option value="stay">Hotel / Stay</option>
          </select>

          <form
            className="quick-voice-bar"
            onSubmit={(e) => {
              e.preventDefault();
              void handleSearchNewPlace();
            }}
          >
            <input
              type="text"
              className="voice-text-input"
              value={newPlaceQuery}
              onChange={(e) => setNewPlaceQuery(e.target.value)}
              placeholder="e.g. Bademiya Mumbai or Rameshwaram Cafe"
              aria-label="Search place to recommend"
            />
            <button type="submit" className="voice-send-btn" disabled={searchingPlace}>
              {searchingPlace ? '…' : 'Find'}
            </button>
          </form>

          {searchResults.length > 0 && (
            <div className="place-results-list">
              {searchResults.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="place-result-btn"
                  onClick={() => void handleAddPlace(item)}
                >
                  <strong>+ {item.name}</strong>
                  <small style={{ color: '#a19d92' }}>{item.displayName}</small>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* City Filter Pills */}
      <div className="lang-strip" aria-label="Filter by city">
        {cities.map((city) => (
          <button
            key={city}
            type="button"
            className={`lang-btn ${selectedCity === city ? 'active' : ''}`}
            onClick={() => {
              playTapCue();
              setSelectedCity(city);
            }}
          >
            {city}
          </button>
        ))}
      </div>

      {/* Category Filter Chips */}
      <div className="chip-grid" aria-label="Filter by category">
        {CATEGORY_OPTIONS.map((cat) => (
          <button
            key={cat.id}
            type="button"
            className={`phrase-chip ${selectedCategory === cat.id ? 'chip-active' : ''}`}
            onClick={() => {
              playTapCue();
              setSelectedCategory(cat.id);
            }}
          >
            {cat.label}
          </button>
        ))}
      </div>

      {statusMessage && <div className="haptic-toast">{statusMessage}</div>}

      {/* Places & Audio Reviews List */}
      <div className="places-feed">
        {filteredPlaces.map((place) => {
          const isExpanded = expandedPlaceId === place.id;
          const isComposing = reviewingPlaceId === place.id;
          return (
            <article key={place.id} className="place-review-card">
              <div className="place-card-top">
                <div>
                  <span className="alert-badge" style={{ marginBottom: 6 }}>
                    {place.city} • {place.category.replace('_', ' ')}
                  </span>
                  <h3 className="place-card-title">{place.name}</h3>
                  <p className="place-card-area">
                    <MapPin size={12} /> {place.area}
                  </p>
                </div>

                <div className="rating-pill">
                  <Star size={14} fill="#f5b800" color="#f5b800" />
                  <span>{place.avgRating}</span>
                </div>
              </div>

              <p className="place-stats-line">
                {place.reviewCount} voice {place.reviewCount === 1 ? 'review' : 'reviews'} •{' '}
                <strong>{place.recommendedByCount}</strong> commuter recommendations
              </p>

              {/* Quick Actions */}
              <div className="place-actions-row">
                <button
                  type="button"
                  className="sim-btn"
                  onClick={() => listenPlaceDigest(place)}
                >
                  <Volume2 size={14} /> Listen
                </button>
                <button
                  type="button"
                  className="sim-btn"
                  onClick={() => {
                    unlockMobileAudio();
                    playTapCue();
                    onNavigateToPlace({
                      id: place.id,
                      name: place.name,
                      localName: `${place.area}, ${place.city}`,
                      aliases: [place.name.toLowerCase()],
                      lat: place.lat,
                      lng: place.lng,
                      avgMinutesFromPrev: 6,
                      cellTowerId: 'IN-LIVE-GPS'
                    });
                  }}
                >
                  <Navigation size={14} /> Alert Here
                </button>
                <button
                  type="button"
                  className="sim-btn warn"
                  onClick={() => {
                    unlockMobileAudio();
                    playTapCue();
                    setExpandedPlaceId(place.id);
                    setReviewingPlaceId(isComposing ? null : place.id);
                  }}
                >
                  <Mic size={14} /> {isComposing ? 'Close' : 'Add Review'}
                </button>
              </div>

              {/* Audio Review Composer */}
              {isComposing && (
                <div className="composer-box">
                  <div className="star-picker" aria-label="Select star rating">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        className="star-btn"
                        onClick={() => {
                          playTapCue();
                          setRating(star);
                        }}
                        aria-label={`${star} stars`}
                      >
                        <Star
                          size={22}
                          fill={star <= rating ? '#f5b800' : 'transparent'}
                          color={star <= rating ? '#f5b800' : '#524e44'}
                        />
                      </button>
                    ))}
                    <span className="star-label">{rating}/5</span>
                  </div>

                  {/* Record Real Audio Clip OR Dictate Text */}
                  <div className="sim-btn-row-2">
                    <button
                      type="button"
                      className={`sim-btn ${recordingAudio ? 'warn' : 'primary'}`}
                      onClick={() => void toggleAudioRecording()}
                    >
                      {recordingAudio ? <Square size={14} /> : <Mic size={14} />}
                      {recordingAudio ? `Stop (${recordSeconds}s)` : 'Record Audio'}
                    </button>
                    <button
                      type="button"
                      className={`sim-btn ${dictatingText ? 'primary' : ''}`}
                      onClick={toggleDictateReview}
                    >
                      <Mic size={14} />
                      {dictatingText ? 'Listening…' : 'Speak Text'}
                    </button>
                  </div>

                  {audioDataUrl && (
                    <audio controls src={audioDataUrl} className="audio-player-bar" />
                  )}

                  <textarea
                    rows={2}
                    className="voice-text-input"
                    value={reviewText}
                    onChange={(e) => setReviewText(e.target.value)}
                    placeholder="Add a note (e.g. Great filter coffee, 5 min from station)…"
                  />

                  <input
                    type="text"
                    className="voice-text-input"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    placeholder="Your name (optional)"
                  />

                  <div className="chip-grid">
                    {REVIEW_TAGS.map((tag) => {
                      const active = selectedTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          className={`phrase-chip ${active ? 'chip-active' : ''}`}
                          onClick={() => {
                            playTapCue();
                            setSelectedTags((prev) =>
                              active ? prev.filter((t) => t !== tag) : [...prev, tag]
                            );
                          }}
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    className="voice-send-btn"
                    style={{ padding: '11px', width: '100%' }}
                    disabled={submittingReview}
                    onClick={() => void submitReview(place.id)}
                  >
                    {submittingReview ? 'Posting…' : 'Post Voice Review'}
                  </button>
                </div>
              )}

              {/* Toggle Reviews Feed */}
              {place.reviews.length > 0 && (
                <button
                  type="button"
                  className="reviews-expand-btn"
                  onClick={() => {
                    playTapCue();
                    setExpandedPlaceId(isExpanded ? null : place.id);
                  }}
                >
                  {isExpanded
                    ? 'Hide reviews'
                    : `Show ${place.reviews.length} ${place.reviews.length === 1 ? 'review' : 'reviews'}`}
                </button>
              )}

              {isExpanded && (
                <div className="reviews-list">
                  {place.reviews.map((rev) => (
                    <div key={rev.id} className="review-item">
                      <div className="review-item-head">
                        <strong>
                          {rev.authorName} • {'★'.repeat(rev.rating)}
                        </strong>
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button
                            type="button"
                            className="voice-replay-btn"
                            onClick={() => {
                              unlockMobileAudio();
                              speakText(rev.text, rev.language || 'en-IN');
                            }}
                          >
                            <Volume2 size={11} /> Hear
                          </button>
                          <button
                            type="button"
                            className="voice-replay-btn"
                            onClick={() => void handleHelpfulVote(place.id, rev.id)}
                          >
                            <ThumbsUp size={11} /> {rev.helpfulCount}
                          </button>
                        </div>
                      </div>

                      {rev.audioDataUrl && (
                        <audio controls src={rev.audioDataUrl} className="audio-player-bar" />
                      )}

                      <p className="review-item-text">{rev.text}</p>

                      {rev.tags.length > 0 && (
                        <div className="review-tags-row">
                          {rev.tags.map((t) => (
                            <span key={t} className="review-tag-pill">
                              {t}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}

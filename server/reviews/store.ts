import type { AudioReview, CommunityPlace, PlaceCategory } from '../../shared/types.js';

const SEED_PLACES: CommunityPlace[] = [
  {
    id: 'place-britannia-mumbai',
    name: 'Britannia & Co. Restaurant',
    city: 'Mumbai',
    area: 'Ballard Estate, Fort (Near CSMT)',
    category: 'restaurant',
    lat: 18.9367,
    lng: 72.8398,
    recommendedByCount: 42,
    avgRating: 4.8,
    reviewCount: 2,
    reviews: [
      {
        id: 'rev-1',
        placeId: 'place-britannia-mumbai',
        authorName: 'Aarav M.',
        rating: 5,
        text: 'Berry Pulao and caramel custard are iconic. Just a 6-minute walk from CSMT Station.',
        language: 'en-IN',
        tags: ['Must Visit', 'Near Station'],
        helpfulCount: 14,
        createdAt: '2026-11-26T10:15:00Z'
      },
      {
        id: 'rev-2',
        placeId: 'place-britannia-mumbai',
        authorName: 'Sneha K.',
        rating: 5,
        text: 'Bhaiya CSMT utar ke seedha walk hai, lunch ke liye best jagah hai.',
        language: 'hi-IN',
        tags: ['Great Food', 'Senior Friendly'],
        helpfulCount: 9,
        createdAt: '2026-11-27T13:20:00Z'
      }
    ]
  },
  {
    id: 'place-mtr-bengaluru',
    name: 'MTR (Mavalli Tiffin Rooms)',
    city: 'Bengaluru',
    area: 'Lalbagh Road (Near MG Road / Lalbagh)',
    category: 'restaurant',
    lat: 12.9552,
    lng: 77.5855,
    recommendedByCount: 38,
    avgRating: 4.9,
    reviewCount: 1,
    reviews: [
      {
        id: 'rev-3',
        placeId: 'place-mtr-bengaluru',
        authorName: 'Karthik R.',
        rating: 5,
        text: 'Crisp masala dosa and filter coffee. Quick service before catching the morning bus.',
        language: 'en-IN',
        tags: ['Must Visit', 'Budget Friendly'],
        helpfulCount: 11,
        createdAt: '2026-11-25T08:40:00Z'
      }
    ]
  },
  {
    id: 'place-vaishali-pune',
    name: 'Vaishali Restaurant',
    city: 'Pune',
    area: 'FC Road, Deccan Gymkhana',
    category: 'restaurant',
    lat: 18.5208,
    lng: 73.8414,
    recommendedByCount: 29,
    avgRating: 4.6,
    reviewCount: 1,
    reviews: [
      {
        id: 'rev-4',
        placeId: 'place-vaishali-pune',
        authorName: 'Prachi D.',
        rating: 5,
        text: 'Deccan stop la utarlya nantar SPDP ani cold coffee nakki ghya!',
        language: 'mr-IN',
        tags: ['Must Visit', 'Student Hub'],
        helpfulCount: 8,
        createdAt: '2026-11-24T17:10:00Z'
      }
    ]
  },
  {
    id: 'place-tunday-lucknow',
    name: 'Tunday Kababi',
    city: 'Lucknow',
    area: 'Aminabad (Near Charbagh)',
    category: 'street_food',
    lat: 26.8467,
    lng: 80.9277,
    recommendedByCount: 51,
    avgRating: 4.8,
    reviewCount: 1,
    reviews: [
      {
        id: 'rev-5',
        placeId: 'place-tunday-lucknow',
        authorName: 'Faizan A.',
        rating: 5,
        text: 'Charbagh station se 10 minute auto ride hai. Galouti kebab bilkul miss mat karna.',
        language: 'hi-IN',
        tags: ['Must Visit', 'Budget Friendly'],
        helpfulCount: 19,
        createdAt: '2026-11-28T19:05:00Z'
      }
    ]
  },
  {
    id: 'place-saravana-delhi',
    name: 'Saravana Bhavan',
    city: 'New Delhi',
    area: 'Janpath, Connaught Place',
    category: 'restaurant',
    lat: 28.6289,
    lng: 77.2194,
    recommendedByCount: 33,
    avgRating: 4.7,
    reviewCount: 1,
    reviews: [
      {
        id: 'rev-6',
        placeId: 'place-saravana-delhi',
        authorName: 'Meera S.',
        rating: 5,
        text: 'Right next to Rajiv Chowk / Connaught Place metro gate. Clean seating and fast South Indian meals.',
        language: 'en-IN',
        tags: ['Accessible', 'Near Station'],
        helpfulCount: 12,
        createdAt: '2026-11-28T12:30:00Z'
      }
    ]
  }
];

const placesStore: CommunityPlace[] = structuredClone(SEED_PLACES);

function recomputeStats(place: CommunityPlace): void {
  place.reviewCount = place.reviews.length;
  if (place.reviews.length === 0) {
    place.avgRating = 5.0;
    return;
  }
  const sum = place.reviews.reduce((acc, r) => acc + r.rating, 0);
  place.avgRating = Number((sum / place.reviews.length).toFixed(1));
}

export function listCommunityPlaces(city?: string, category?: string): CommunityPlace[] {
  return placesStore
    .filter((p) => {
      if (city && city !== 'All' && p.city.toLowerCase() !== city.toLowerCase()) return false;
      if (category && category !== 'all' && p.category !== category) return false;
      return true;
    })
    .sort((a, b) => b.recommendedByCount - a.recommendedByCount || b.avgRating - a.avgRating);
}

export function addOrRecommendPlace(input: {
  name: string;
  city: string;
  area: string;
  category: PlaceCategory;
  lat: number;
  lng: number;
}): CommunityPlace {
  const existing = placesStore.find(
    (p) =>
      p.name.toLowerCase() === input.name.trim().toLowerCase() &&
      p.city.toLowerCase() === input.city.trim().toLowerCase()
  );
  if (existing) {
    existing.recommendedByCount += 1;
    return existing;
  }

  const created: CommunityPlace = {
    id: `place-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: input.name.trim(),
    city: input.city.trim() || 'India',
    area: input.area.trim() || input.city.trim(),
    category: input.category,
    lat: input.lat,
    lng: input.lng,
    recommendedByCount: 1,
    avgRating: 5.0,
    reviewCount: 0,
    reviews: []
  };
  placesStore.unshift(created);
  return created;
}

export function addAudioReview(input: {
  placeId: string;
  authorName: string;
  rating: number;
  text: string;
  language: string;
  audioDataUrl?: string;
  durationSec?: number;
  tags?: string[];
}): AudioReview | null {
  const place = placesStore.find((p) => p.id === input.placeId);
  if (!place) return null;

  const clampedRating = Math.max(1, Math.min(5, Math.round(input.rating)));
  const review: AudioReview = {
    id: `rev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    placeId: input.placeId,
    authorName: input.authorName.trim() || 'Commuter',
    rating: clampedRating,
    text: input.text.trim(),
    language: input.language || 'en-IN',
    audioDataUrl: input.audioDataUrl,
    durationSec: input.durationSec,
    tags: Array.isArray(input.tags) ? input.tags.slice(0, 4) : [],
    helpfulCount: 0,
    createdAt: new Date().toISOString()
  };

  place.reviews.unshift(review);
  if (clampedRating >= 4) {
    place.recommendedByCount += 1;
  }
  recomputeStats(place);
  return review;
}

export function upvoteHelpfulReview(reviewId: string): AudioReview | null {
  for (const place of placesStore) {
    const rev = place.reviews.find((r) => r.id === reviewId);
    if (rev) {
      rev.helpfulCount += 1;
      return rev;
    }
  }
  return null;
}

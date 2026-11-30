import cors from 'cors';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  HealthResponse,
  NluParseRequest,
  PlaceCategory,
  TranslateRequest
} from '../shared/types.js';
import { TRANSIT_ROUTES } from './data/routes.js';
import { tryGeminiFallback } from './nlu/geminiFallback.js';
import { parseVoiceCommand } from './nlu/parser.js';
import { searchIndiaPlaces } from './places/nominatim.js';
import {
  addAudioReview,
  addOrRecommendPlace,
  listCommunityPlaces,
  upvoteHelpfulReview
} from './reviews/store.js';
import { SUPPORTED_TRANSLATION_LANGUAGES, translateText } from './translate/translator.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export function createApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));

  // In-memory trip log for demo telemetry & accuracy monitoring
  const recentLogs: Array<{
    timestamp: string;
    transcript: string;
    intent: string;
    language: string;
    confidence: number;
  }> = [];

  app.get('/api/health', (_req, res) => {
    const geminiConfigured = Boolean(process.env.GEMINI_API_KEY?.trim());
    const payload: HealthResponse = {
      status: 'ok',
      service: 'BoliSetu Voice-First Transit Companion',
      version: '1.0.0',
      nluEngine: geminiConfigured ? 'built-in-hinglish-nlu + gemini-hybrid' : 'built-in-hinglish-nlu (offline-ready)',
      geminiConfigured,
      timestamp: new Date().toISOString()
    };
    res.json(payload);
  });

  app.get('/api/routes', (_req, res) => {
    res.json({ routes: TRANSIT_ROUTES });
  });

  app.get('/api/places/search', async (req, res) => {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const lat = typeof req.query.lat === 'string' ? Number(req.query.lat) : undefined;
    const lng = typeof req.query.lng === 'string' ? Number(req.query.lng) : undefined;
    const places = await searchIndiaPlaces(q, lat, lng);
    res.json({ places });
  });

  app.get('/api/translate/languages', (_req, res) => {
    res.json({ languages: SUPPORTED_TRANSLATION_LANGUAGES });
  });

  app.post('/api/translate', async (req, res) => {
    const body = req.body as TranslateRequest;
    if (!body || typeof body.text !== 'string' || typeof body.targetLang !== 'string') {
      res.status(400).json({ error: 'Request body must include "text" and "targetLang".' });
      return;
    }
    const result = await translateText({
      text: body.text,
      sourceLang: body.sourceLang || 'auto',
      targetLang: body.targetLang
    });
    res.json(result);
  });

  // Enterprise Community Places, Ratings & Voice Audio Reviews API
  app.get('/api/reviews/places', (req, res) => {
    const city = typeof req.query.city === 'string' ? req.query.city : undefined;
    const category = typeof req.query.category === 'string' ? req.query.category : undefined;
    const places = listCommunityPlaces(city, category);
    res.json({ places });
  });

  app.post('/api/reviews/places', (req, res) => {
    const body = req.body as {
      name?: string;
      city?: string;
      area?: string;
      category?: PlaceCategory;
      lat?: number;
      lng?: number;
    };
    if (!body?.name || typeof body.lat !== 'number' || typeof body.lng !== 'number') {
      res.status(400).json({ error: 'Place "name", numeric "lat", and numeric "lng" are required.' });
      return;
    }
    const created = addOrRecommendPlace({
      name: body.name,
      city: body.city || 'India',
      area: body.area || '',
      category: body.category || 'restaurant',
      lat: body.lat,
      lng: body.lng
    });
    res.status(201).json({ place: created });
  });

  app.post('/api/reviews', (req, res) => {
    const body = req.body as {
      placeId?: string;
      authorName?: string;
      rating?: number;
      text?: string;
      language?: string;
      audioDataUrl?: string;
      durationSec?: number;
      tags?: string[];
    };
    if (!body?.placeId || typeof body.rating !== 'number' || (!body.text?.trim() && !body.audioDataUrl)) {
      res.status(400).json({ error: 'Provide placeId, rating (1-5), and either review text or audioDataUrl.' });
      return;
    }
    const review = addAudioReview({
      placeId: body.placeId,
      authorName: body.authorName || 'Commuter',
      rating: body.rating,
      text: body.text || 'Recorded voice audio review',
      language: body.language || 'en-IN',
      audioDataUrl: body.audioDataUrl,
      durationSec: body.durationSec,
      tags: body.tags
    });
    if (!review) {
      res.status(404).json({ error: 'Place not found.' });
      return;
    }
    res.status(201).json({ review });
  });

  app.post('/api/reviews/:id/helpful', (req, res) => {
    const updated = upvoteHelpfulReview(req.params.id);
    if (!updated) {
      res.status(404).json({ error: 'Review not found.' });
      return;
    }
    res.json({ review: updated });
  });

  app.post('/api/nlu/parse', async (req, res) => {
    const body = req.body as NluParseRequest;
    if (!body || typeof body.transcript !== 'string') {
      res.status(400).json({ error: 'Request body must include a string "transcript".' });
      return;
    }

    const localResult = parseVoiceCommand(body);
    let result = localResult;

    // If not in curated demo routes, look up ANY station/bus stop/place across India via OpenStreetMap
    if (localResult.needsGeocode && localResult.destinationQuery) {
      const places = await searchIndiaPlaces(
        localResult.destinationQuery,
        body.userLat,
        body.userLng
      );
      if (places.length > 0) {
        const top = places[0];
        result = {
          intent: 'set_destination',
          detectedLanguage: localResult.detectedLanguage,
          confidence: 0.86,
          rawTranscript: localResult.rawTranscript,
          cleanedTranscript: localResult.cleanedTranscript,
          matchedStop: {
            id: top.id,
            name: top.name,
            localName: top.displayName.split(',').slice(1, 3).join(', ').trim() || 'India Transit',
            aliases: [top.name.toLowerCase()],
            lat: top.lat,
            lng: top.lng,
            avgMinutesFromPrev: 5,
            cellTowerId: 'IN-LIVE-GPS'
          },
          matchedRouteId: 'live-india-gps',
          matchedRouteName: 'Live GPS Map (India)',
          spokenReply: `Setting alert for ${top.name}. I will track your live GPS and wake you before arrival.`,
          spokenLang: localResult.spokenLang,
          visualBanner: `Destination: ${top.name} | Live GPS Alert Active`,
          engine: 'osm-nominatim-india'
        };
      }
    }

    if (result.intent === 'unknown') {
      result = await tryGeminiFallback(body, result);
    }

    recentLogs.unshift({
      timestamp: new Date().toISOString(),
      transcript: body.transcript.slice(0, 120),
      intent: result.intent,
      language: result.detectedLanguage,
      confidence: result.confidence
    });
    if (recentLogs.length > 25) recentLogs.pop();

    res.json(result);
  });

  app.get('/api/telemetry', (_req, res) => {
    res.json({
      totalParsed: recentLogs.length,
      recentLogs
    });
  });

  // Serve built Vite client in production / Docker
  const clientDistDir = path.resolve(__dirname, '..', 'client');
  if (fs.existsSync(clientDistDir)) {
    app.use(express.static(clientDistDir));
    app.get('*', (req, res, next) => {
      if (req.path.startsWith('/api')) {
        next();
        return;
      }
      res.sendFile(path.join(clientDistDir, 'index.html'));
    });
  }

  return app;
}

const isMainModule =
  process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename);

if (isMainModule) {
  const port = Number(process.env.PORT ?? 3000);
  const app = createApp();
  app.listen(port, '0.0.0.0', () => {
    console.log(`BoliSetu server running on http://0.0.0.0:${port}`);
  });
}

# BoliSetu (`बोलीसेतु`) — Voice-First Transit Stop-Alert & Local Talk Companion

**Live App (HTTPS):** https://bolisetu.vercel.app  
**GitHub Repository:** https://github.com/yashpandey0229-developer/bolisetu

BoliSetu is a hands-free, voice-first mobile web app (PWA) built for public transit commuters and travelers in India and abroad. Commuters speak their destination naturally in **Indian English, Hindi, Hinglish, or Marathi**—and BoliSetu plots the journey on a **real OpenStreetMap**, tracks live GPS (or offline cell-tower/route-timing fallback), wakes them with chimes, voice alerts, and haptic vibration before arrival, and includes a **16-language Two-Way Voice Translator** to speak directly with local drivers and conductors.

## Key Features

- **Hands-Free Voice-First Stop Alerts**:
  - **Set Destination**: Supports Indian English (*"Notify me when we reach Dadar Station"*), Hinglish (*"Mujhe MG Road station utarna hai"*, *"Bhaiya Dadar aane pe bata dena"*, *"Agle bus stop pe bata dena"*), Hindi, and Marathi (*"Dadar la utraycha ahe, sangshil ka?"*).
  - **Smart Ambiguity Resolution**: Speaking *"Dadar"* triggers spoken disambiguation (*"Did you mean Dadar Central or Dadar Western? Speak 1 for Central, 2 for Western"*).
  - **In-Transit Status Check**: Asking *"Where are we now?"* or *"Abhi kahan pahunche hain?"* announces the approaching stop or live GPS distance while flashing the high-contrast progress bar.
  - **Pre-Arrival & Wake-Up Arrival Alarm**: Warns 2 stops / 1.5 km before arrival, then triggers a continuous audio chime, spoken *"Wake up! Next stop is ... Prepare to alight."*, and haptic vibration (`navigator.vibrate`)—dismissible by tap or voice (*"Stop"* / *"Band karo"*).
- **Real Interactive Maps & Anywhere-in-India Search**:
  - Powered by **Leaflet + OpenStreetMap** and **Nominatim India geocoding** (`GET /api/places/search`), so commuters in any Indian city can speak or search any bus stop, railway station, metro, or landmark—not just preset demo routes.
  - Includes 5 curated multi-stop routes (Mumbai Central Local, Mumbai Western Local, BEST Bus 37, Bengaluru BMTC/Metro MG Road, Mumbai Metro Line 1) for instant simulation.
- **Two-Way Voice Translator (16 Indian & Global Languages)**:
  - Speak in your language (e.g., English or Hindi) and BoliSetu displays large high-contrast local script + pronunciation and speaks aloud in **Tamil, Telugu, Kannada, Marathi, Bengali, Gujarati, Japanese, French, Spanish, German, Arabic, Korean, Thai, or Portuguese**—with one-tap `⇄` swap for the driver or local to reply.
  - Built-in **offline transit phrasebook** fallback guarantees essential commuter phrases work even without connectivity.
- **City Places, Ratings & Voice Audio Reviews**:
  - Browse and filter recommended restaurants, street food, transit hubs, landmarks, and stays across cities (`Mumbai`, `Bengaluru`, `Pune`, `Lucknow`, `New Delhi`, plus any city you recommend via OpenStreetMap).
  - Record real voice audio reviews (`MediaRecorder`), dictate reviews (`Speak Text`), add 1–5 star ratings & accessibility tags, vote helpful, listen to hands-free audio digests, and tap **Alert Here** to navigate straight to any recommended spot.
- **Mobile Resilience & Edge-Case Protection**:
  - **Mobile Browser Mic & TTS Fixes**: Synchronous mobile audio unlocking, non-blocking `SpeechRecognition` (avoids Android hardware mic contention), and regional voice-pack fallbacks.
  - **GPS Tunnel / Metal-Bus Attenuation**: Seamless fallback indicator to cached cell-tower IDs & route stop-timing dead-reckoning.
  - **Zero Required Secret Keys**: Custom phonetic Hinglish/Hindi/Marathi NLU runs 100% locally (`GEMINI_API_KEY` is strictly optional).

## Quick Start (Docker — One Command)

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.  
No `.env` file or API keys are required.

## Live Cloud Deployment

- **Vercel (Live):** Connected to `main` via [vercel.json](vercel.json) and [api/index.ts](api/index.ts) → https://bolisetu.vercel.app
- **Render (Docker Blueprint):** Uses [render.yaml](render.yaml) and [Dockerfile](Dockerfile)
- **Fly.io:** Uses [fly.toml](fly.toml) (`bom` Mumbai region)

## Local Development & Tests

```bash
npm install
npm run dev      # Vite (:5173) + Express API (:3000)
npm run build    # Production client + server build
npm test         # Unit & HTTP API test suite
```

## Project Structure

- `server/index.ts` — Express API (`/api/health`, `/api/routes`, `/api/places/search`, `/api/nlu/parse`, `/api/translate`, `/api/translate/languages`, `/api/reviews/places`, `/api/reviews`)
- `server/reviews/store.ts` — Multi-city places, star ratings, recommendations & audio reviews store
- `server/nlu/parser.ts` — Hinglish/Hindi/Marathi/Indian-English phonetic NLU & disambiguation engine
- `server/places/nominatim.ts` — OpenStreetMap Nominatim India-wide stop & place geocoder
- `server/translate/translator.ts` — Multi-language translation service with offline transit phrasebook fallback
- `server/data/routes.ts` — Curated Indian public transit routes with GPS & cell-tower anchors
- `src/App.tsx` — Charcoal-and-yellow voice-first UI, alert state machine, and collapsible Simulator Lab
- `src/components/TransitMap.tsx` — Interactive Leaflet OpenStreetMap with live GPS & destination geofence
- `src/components/TranslatorBridge.tsx` — Two-way 16-language Voice Translator & travel phraseboard
- `src/components/PlacesReviews.tsx` — City discovery, audio review recorder (`MediaRecorder`), star ratings & TTS digest
- `src/utils/audioEngine.ts` — Mobile-safe Web Audio chimes, TTS unlock/fallback, and haptics
- `src/utils/speechRecognizer.ts` — Web Speech API wrapper with Indian & global locale support
- `docs/BoliSetu_Pitch_Deck.pdf` — Hackathon Pitch Deck (text-searchable PDF)
- `docs/DEMO_SCRIPT.md` — 3-minute YouTube demo walkthrough script

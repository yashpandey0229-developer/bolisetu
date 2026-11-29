# BoliSetu (`बोलीसेतु`) — Voice-First Transit Stop-Alert Companion

BoliSetu is a hands-free, voice-first mobile web app built for public transit commuters in India (local trains, city buses, metro corridors, and shared autos). Commuters speak their destination naturally in Indian English, Hindi, Hinglish, or Marathi—and BoliSetu tracks the journey and wakes them up with voice alerts, continuous audio chimes, and haptic vibration patterns before and upon arrival.

## Key Features Implemented

- **Hands-Free Voice-First Flow**:
  - **Set Destination**: Supports Indian English (*"Notify me when we reach Dadar Station"*), Hinglish (*"Mujhe MG Road station utarna hai"*, *"Bhaiya Dadar aane pe bata dena"*, *"Agle bus stop pe bata dena"*), Hindi, and Marathi (*"Dadar la utraycha ahe, sangshil ka?"*).
  - **Ambiguity Resolution**: Speaking *"Dadar"* triggers spoken disambiguation (*"Did you mean Dadar Central or Dadar Western? Speak 1 for Central, 2 for Western"*).
  - **In-Transit Status Check**: Asking *"Where are we now?"* or *"Abhi kahan pahunche hain?"* announces the approaching stop and remaining stop count while flashing the high-contrast progress bar.
  - **Pre-Arrival & Wake-Up Arrival Alerts**: Warns 2 stops before, 1 stop before, and triggers a continuous chime + spoken wake-up alert + haptic vibration (`navigator.vibrate`) upon arrival.
- **Background Noise Filtering & GPS Attenuation Resilience**:
  - **Web Audio DSP Pipeline**: High-pass filter (130 Hz) to cut diesel bus engine rumble + low-pass filter (3.8 kHz) to attenuate traffic horns + dynamic compressor.
  - **Zero-Key Offline-Ready NLU**: Custom phonetic Indian-accent & code-switching NLU parser (`server/nlu/parser.ts`) runs locally with zero required API keys (`GEMINI_API_KEY` is strictly optional).
  - **GPS Dropout Mitigation**: Automatic fallback badge and route-timing dead-reckoning when GPS attenuates inside crowded metal buses or tunnels.
- **High-Contrast Accessible UI**: Massive single mic button, WCAG AAA dark/amber contrast, Devanagari + Latin typography, and audio cues on every tap.

## Quick Start (Docker — One Command)

```bash
docker compose up --build
```

Then open **http://localhost:3000** in your browser.  
No `.env` file or API keys are required.

## Live Cloud Deployment (HTTPS for Mobile Mic & GPS)

Mobile browsers require `https://` for live Microphone (`SpeechRecognition` / `getUserMedia`) and GPS (`watchPosition`) access. This repository includes ready-to-deploy Docker manifests:

- **Vercel (Instant Serverless + Static)**: Connect your GitHub repo on [Vercel](https://vercel.com/new) or run `npx vercel --prod` (`vercel.json` and `api/index.ts` are preconfigured).
- **Render (Free Docker Blueprint)**: Push this repo to GitHub, open [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint** (or **Web Service** → **Docker**), and select your repo. `render.yaml` automatically builds `Dockerfile`, exposes port `3000`, and monitors `/api/health`.
- **Fly.io**: Run `fly launch --copy-config` (uses `fly.toml` in Mumbai `bom` region).
- **Railway**: Connect your GitHub repo — Railway detects `Dockerfile` and deploys automatically on port `3000`.

## Local Development

```bash
npm install
npm run dev
```

- Frontend dev server: `http://localhost:5173`
- Backend API server: `http://localhost:3000`

## Verification & Tests

```bash
npm run build
npm test
```

## Project Structure

- `server/index.ts` — Express API (`/api/health`, `/api/routes`, `/api/nlu/parse`, `/api/telemetry`) and static client serving
- `server/data/routes.ts` — Curated Mumbai Central, Mumbai Western, BEST Bus 37, Bengaluru BMTC/Metro MG Road, and Mumbai Metro Line 1 routes with cell-tower anchors
- `server/nlu/parser.ts` — Hinglish/Hindi/Marathi/Indian-English intent parser, phonetic normalizer, and ambiguity resolver
- `src/App.tsx` — High-contrast voice-first UI, alert state machine, and interactive Transit Simulator & Edge-Case Lab
- `src/utils/audioEngine.ts` — Web Audio chime synthesizer, TTS engine, haptics, and 130Hz–3.8kHz noise-filtering DSP monitor
- `src/utils/speechRecognizer.ts` — Browser Web Speech API wrapper with multi-locale support
- `docs/BoliSetu_Pitch_Deck.pdf` — Hackathon Pitch Deck (text-first PDF)
- `docs/DEMO_SCRIPT.md` — 3-minute YouTube demo walkthrough script

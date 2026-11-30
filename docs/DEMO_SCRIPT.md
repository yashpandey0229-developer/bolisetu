# BoliSetu — 3-Minute Demo Video Script

**Target Duration:** ~2 minutes 50 seconds (under the 3-minute limit)  
**Setup:** Open **https://bolisetu.vercel.app** (or `http://localhost:3000` via `docker compose up`) on Chrome mobile or desktop mobile-view.

---

### 0:00 – 0:25 | The Problem & Hook
- **Visual:** Show the modern BoliSetu home screen with the transit hero banner, massive **Tap to Speak** mic button, and interactive OpenStreetMap.
- **Narration:** *"Every day, over 150 million commuters ride crowded buses, local trains, and shared autos across India. Missing display boards, regional language barriers, and deafening noise make missing your stop a daily source of anxiety. Meet **BoliSetu**—a hands-free, voice-first transit stop-alert companion and local talk bridge."*

### 0:25 – 1:05 | Step 1: Voice Destination, Ambiguity & All-India Map
- **Action 1:** Open **Simulator & Edge-Case Lab** at the bottom and tap **Ambiguous: "Dadar"** (or speak *"Dadar"*).
- **App Response:** BoliSetu speaks: *"Did you mean Dadar Central or Dadar Western? Speak 1 for Central, 2 for Western."*
- **Action 2:** Speak *"1"* (or tap choice `1`). BoliSetu confirms: *"Setting alert for Dadar Central. I will remind you 2 stops before and upon arrival."* Show the route and destination pin plotted on the live OpenStreetMap!
- **Action 3:** Show anywhere-in-India capability by typing/speaking *"Mujhe Charbagh Lucknow utarna hai"* — BoliSetu finds it on OpenStreetMap anywhere in India!

### 1:05 – 1:45 | Step 2: Status Check, Noise & GPS Drop + Step 3: Wake-Up Alarm
- **Action:** Switch back to Mumbai Central Line → set **Dadar Central** → tap **Where are we now?** (*"Approaching Byculla Station. 2 stops remaining..."* + flashing progress bar).
- **Edge Cases:** Tap **Simulate GPS Drop** (switches to **Cell-Tower Cache**) and **Bus Noise Burst** (shows DSP noise isolation).
- **Arrival:** Tap **Next Stop** until reaching **Dadar Central** → full-screen red/amber wake-up overlay flashes, continuous chime plays, and BoliSetu speaks: *"Wake up! Next stop is Dadar Central. Prepare to alight."* Tap **I'm Awake — Stop Alert** (or say *"Band karo"*).

### 1:45 – 2:20 | Feature 2: Two-Way Voice Translator (16 Languages)
- **Action:** Tap **Translator** at the top. Pick **English → Tamil** (or **Japanese / French**).
- **Action:** Tap **Speak** (or tap *"Does this go to the station?"*). BoliSetu shows large local script and speaks it aloud so the conductor/driver understands immediately. Tap **⇄** to show how a local can reply in their language.

### 2:20 – 2:45 | Feature 3: City Places & Voice Audio Reviews
- **Action:** Tap **Places** at the top. Filter by city (e.g. Mumbai / Lucknow), tap **Listen** for a hands-free audio digest, tap **Add Review** to show 1–5 star ratings + **Record Audio** / **Speak Text**, and tap **Alert Here** on a restaurant to jump straight to Stop Alert with it pinned on the live map!

### 2:45 – 2:55 | Closing
- **Narration:** *"BoliSetu runs live at bolisetu.vercel.app and starts locally in one command via Docker with zero required API keys—making public transit and city discovery accessible everywhere."*

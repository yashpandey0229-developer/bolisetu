# BoliSetu — 3-Minute Demo Video Script

**Target Duration:** ~2 minutes 45 seconds (under the 3-minute limit)  
**Setup:** Open `http://localhost:3000` (started via `docker compose up`) in Chrome, ideally resized to mobile width or side-by-side so the massive mic button is front and center.

---

### 0:00 – 0:25 | The Problem & Hook
- **Visual:** Show the BoliSetu home screen with its single massive high-contrast mic button.
- **Narration:** *"Every day, over 150 million commuters ride crowded buses, local trains, and shared autos across India. Broken display boards, unfamiliar scripts, and deafening traffic make missing your stop a daily source of anxiety—especially for visually impaired riders, senior citizens, and first-time travelers. Meet **BoliSetu**—a hands-free, voice-first transit stop-alert companion."*

### 0:25 – 1:10 | Step 1: Voice Destination + Ambiguity + Hinglish
- **Action 1:** Tap **Tap to Speak** (or click the **Ambiguous: "Dadar"** chip / speak *"Dadar"*).
- **App Response:** BoliSetu speaks: *"Did you mean Dadar Central or Dadar Western? Speak 1 for Central, 2 for Western."*
- **Action 2:** Speak *"1"* (or tap choice `1`).
- **App Response:** BoliSetu plays the confirmation chime and announces: *"Setting alert for Dadar Central. I will remind you 2 stops before and upon arrival."* Highlight the high-contrast `Destination: Dadar Central | Alert: Active` banner.
- **Action 3:** Demonstrate code-switching by speaking/tapping *"Mujhe MG Road station utarna hai"* or *"Dadar la utraycha ahe, sangshil ka?"* to show Hinglish & Marathi support.

### 1:10 – 1:45 | Step 2: Live Ride, Noise Filter & Status Check
- **Action:** Switch back to Mumbai Central Line, set destination to **Kurla Station** or **Ghatkopar Station**, and click **Auto-Ride** inside the Simulator Lab.
- **Edge Case 1 (Noise):** Click **Bus Noise Burst** to demonstrate the 130Hz–3.8kHz DSP noise filter isolating speech from diesel engine rumble and traffic horns.
- **Edge Case 2 (GPS Attenuation):** Click **Simulate GPS Drop** to show the automatic switch to **Cell-Tower Cache** & route-timing dead-reckoning inside crowded metal buses/tunnels.
- **Status Check:** Ask *"Where are we now?"* — BoliSetu announces *"Approaching Kurla Station. 2 stops remaining until Ghatkopar Station"* while flashing the progress bar.

### 1:45 – 2:30 | Step 3: 2-Stop Warning & Wake-Up Arrival Alert
- **Action:** Let Auto-Ride step to 2 stops remaining (triggers warning chime + haptic notice), 1 stop remaining, and finally **Arrival**.
- **App Response:** Full-screen high-contrast wake-up modal flashes, continuous arrival chime rings, haptic pattern triggers, and BoliSetu speaks: *"Wake up! Next stop is Ghatkopar Station. Prepare to alight."*
- **Action:** Tap **I'm Awake — Stop Alert** (or say *"Band karo"*) to dismiss.

### 2:30 – 2:45 | Closing
- **Narration:** *"BoliSetu runs locally in Docker with zero required API keys, supports Indian English, Hindi, Hinglish, and Marathi, and makes every public transit journey stress-free and accessible."*

# Voca

AI smart glasses that help stroke survivors with aphasia speak. HackRift 2026. See [docs/SPEC.md](docs/SPEC.md).

## Run (localhost only, D-012)

**Quickest:** `npm run demo`. It stops any old server, builds, shares to your phone over Tailscale, prints the links and opens the dashboard. Ctrl+C stops everything.

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY, ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID
npm run build && npm start   # http://localhost:3000 (use npm run dev while coding)
```

1. Open the dashboard at `http://localhost:3000`.
2. Open the glasses simulator at `http://localhost:3000/glasses` (button "Simulator" on the dashboard).
3. In the simulator, pick a scenario and press **Tap temple** (Space). Nod (N) or shake (S) to answer.

Without keys the app runs on mock AI answers and stays silent. With `GEMINI_API_KEY`, Gemini also does the voice.

## Host on Render (no laptop)

1. Render dashboard → **New → Blueprint** → pick this GitHub repo. It reads `render.yaml`.
2. Fill in `GEMINI_API_KEY` and choose a `VOCA_PASSWORD`. Deploy (about 3 minutes).
3. Open `https://voca-xxxx.onrender.com/glasses` on the phone (mobile data is fine). The browser asks for the password once; any username works.

History resets on every deploy. The `starter` plan stays awake; `free` sleeps after 15 minutes idle.

## Test each part on its own

Every part works without the others, so each can be tested alone.

- **Dashboard alone (no glasses):** hold **Space** (or click **Speak**) and talk into this computer's mic. Release to send. Answer with **Y/N**.
- **Glasses simulator alone (no dashboard):** turn on **Play the voice on this device**. Even with no screen playing the voice, the server leaves "speaking" after 12 s.
- **Two phones (main mock-up, D-033):** run `npm run demo`, then open the printed links. Phone 1, worn as the glasses: `/glasses` (camera only, shows no text). Phone 2, on the wheelchair: `/companion`. Point with phone 1 and just speak: phone 2 listens all the time. Clear speech is said straight away; otherwise phone 2 asks "Say this?" (Yes/No there, or nod phone 1). Phone 2 says it out loud.
- **One phone:** open `/glasses?solo` on the phone, point at something, **hold the screen and speak**, let go. The suggestion appears on the screen ("Say this?"). **Nod** the phone to say it out loud through the phone speaker, **shake** for the next one. The dashboard only watches (D-026).
- **Camera sources:** `/glasses` is the camera page. On a **phone** it is the glasses simulator. On a **laptop** it sends the **webcam** (a real camera, not a simulator). Real hardware posts to the same API: the **XIAO ESP32S3 Sense** tiny camera on the glasses (firmware to come). With no camera at all, `/glasses/test` is the **test bench** (drawn scenes, typed speech, Nod/Shake).
- **Phone as the glasses (mock-up):** on a phone, `/glasses` shows only the rear camera behind a glasses frame. It has no buttons. Everything else happens on the dashboard: hold **Space** and speak into the laptop mic, and the phone sends its frame with that speech. Nod or shake the phone to answer (the camera sees the picture move, D-024), or press **Y/N**. Point at a menu item with your finger, and the AI finds the finger in the picture. Phones only allow the camera over https, so:
  1. Install Tailscale on the laptop and the phone, signed in to the same account.
  2. Run `npm start`, then `npm run phone`. It prints `https://<laptop>.<tailnet>.ts.net:8443/`.
  3. Open that link plus `/glasses` on the phone, hold it sideways and tap once for full screen. iPhone Safari has no page full screen, so use Share → **Add to Home Screen** and open it from there.
  4. `npm run phone:off` stops sharing.
  On a laptop, `/glasses` shows the same view with the webcam.
  Cloudflare quick tunnels don't work here: they hold back Server-Sent Events (D-021).
- **Server alone:** `curl -X POST localhost:3000/api/frame -H 'content-type: application/json' -d '{"kind":"capture","pointing":false,"speechText":"teh peng"}'`, then watch `curl -N localhost:3000/api/stream`.

## How the glasses talk to the server

| Direction | Route | What |
| --- | --- | --- |
| Glasses → server | `POST /api/frame` | `preview` frames ~4 fps (image, pointing point, head motion) and one `capture` per tap (adds audio or text) |
| Glasses → server | `POST /api/confirm` | `nod` / `shake`, detected on the glasses by `src/lib/gesture/` |
| Dashboard → server | `POST /api/control` | capture request, retry, browse, language, spoken |
| Server → everyone | `GET /api/stream` | Server-Sent Events: `state`, `preview`, `capture`, `command` |

Shapes live in [src/lib/types.ts](src/lib/types.ts). Real glasses must speak the same API.

## Scripts

- `npm run reset-history`: empty `data/history.json` before a demo.
- `npx tsx scripts/check-mock.ts`, `node --experimental-strip-types src/lib/gesture/imu.check.ts`, `node --experimental-strip-types src/lib/gesture/camera.check.ts`: self-checks.

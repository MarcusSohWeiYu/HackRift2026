# Voca

AI smart glasses for people with motor speech disorders, such as dysarthria from cerebral palsy. The wearer says what they mean, even if it comes out slurred, and can look or point at what they mean. Gemini combines the sounds, the picture and the conversation into a clear sentence, the wearer confirms it with a head movement (or a button), and Voca says it out loud. HackRift 2026.

Docs: [SPEC](docs/SPEC.md) (what and why) · [STATUS](docs/STATUS.md) (what's done) · [DECISIONS](docs/DECISIONS.md) · [WORKLOG](docs/WORKLOG.md) · [user research plan](docs/outreach-plan.md).

## Run it

**Quickest:** `npm run demo`. It stops any old server on port 3000, builds, shares the app to phones over Tailscale, prints the links and starts the server. Ctrl+C stops everything.

By hand:

```bash
npm install
cp .env.example .env.local   # add GEMINI_API_KEY (needed for real answers and the voice)
npm run build && npm start   # http://localhost:3000 (npm run dev while coding)
```

Without `GEMINI_API_KEY` the app gives labelled mock answers and speaks nothing. With it, Gemini interprets and also speaks (voice Charon, D-027). `TTS_PROVIDER=elevenlabs` swaps the voice.

## Pages

| Page | What it is |
| --- | --- |
| `/` | Dashboard for the judges: 5 panels (Live view, What we heard, How the AI decided, Confirmation, Spoken). Hold **Space** or click **Speak** to talk into the laptop mic; **Y/N** to answer. |
| `/glasses` | The glasses camera. On a laptop it sends the **webcam** (the main prototype, D-030). On a phone it shows only the rear camera behind a glasses frame, no text or sound (D-033). Nod or shake is read from the camera motion (D-024). |
| `/companion` | The phone on the wheelchair: always listening, the private "Say this?" card with big Yes/No, and it plays the voice (D-033, D-034). |
| `/glasses?solo` | One phone does everything: hold the screen to talk, check on screen, nod to say it aloud (D-026). |
| `/glasses/test` | Test bench with no camera: drawn scenes, typed speech, Nod/Shake buttons. Also the demo backup. |
| `/menus` | Real stall menu photos to point the camera at. |

Clear, complete speech is said straight away. Anything else is checked with the wearer first, so a wrong guess is never said out loud (D-026, D-034).

## Ways to demo

- **Laptop only (main prototype):** open `/` and `/glasses` on the laptop. Point at a menu in front of the webcam, hold Space and speak, answer with Y/N.
- **Two phones:** run `npm run demo` and open the printed links. Phone 1, worn as the glasses: `/glasses`. Phone 2, on the wheelchair: `/companion`. Point with phone 1 and just speak.
- **One phone:** open `/glasses?solo` on the phone.
- **No camera:** `/glasses/test`, or play recorded clips with `npm run demo:clips -- 1731 --open`.

### Phones need https

Phones only allow the camera and mic over https, so the laptop shares the app over Tailscale (D-021):

1. Install Tailscale on the laptop and the phones, signed in to the same account.
2. `npm start`, then `npm run phone`. It prints `https://<laptop>.<tailnet>.ts.net:8443/`. (`npm run demo` does both.)
3. On iPhone, use Share → **Add to Home Screen** for full screen.
4. `npm run phone:off` stops sharing.

Cloudflare quick tunnels don't work: they hold back Server-Sent Events.

### Host on Render (no laptop)

1. Render dashboard → **New → Blueprint** → pick this repo. It reads `render.yaml`.
2. Fill in `GEMINI_API_KEY` and choose a `VOCA_PASSWORD`. Deploy (about 3 minutes).
3. Open `https://voca-xxxx.onrender.com/glasses` on the phone (mobile data is fine). The browser asks for the password once; any username works.

History resets on every deploy. The `starter` plan stays awake; `free` sleeps after 15 minutes idle (D-031).

## How the parts talk to the server

| Direction | Route | What |
| --- | --- | --- |
| Glasses → server | `POST /api/frame` | `preview` frames ~4 fps (image, pointing point, head motion) and one `capture` per turn (adds audio or text) |
| Glasses / companion → server | `POST /api/confirm` | `nod` / `shake` |
| Dashboard / companion → server | `POST /api/control` | capture request (may carry laptop audio), retry, browse, spoken, reset |
| Server → everyone | `GET /api/stream` | Server-Sent Events: `state`, `preview`, `capture`, `command` |
| Anyone | `POST /api/interpret` | One-off interpretation (used by the eval scripts) |

Shapes live in [src/lib/types.ts](src/lib/types.ts). Real glasses must speak the same API. Every part works on its own (D-022). For example, the server alone:

```bash
curl -X POST localhost:3000/api/frame -H 'content-type: application/json' -d '{"kind":"capture","pointing":false,"speechText":"teh peng"}'
curl -N localhost:3000/api/stream
```

## Scripts

| Command | What |
| --- | --- |
| `npm run demo` | Build, share to phones, start, print links |
| `npm run phone` / `phone:off` | Start or stop the Tailscale https link |
| `npm run reset-history` | Empty `data/history.json` before a demo |
| `npm run lint` | ESLint |
| `npm run samples` | Download the APROCSA aphasia clips into `data/datasets/` (git-ignored, research licence) |
| `npm run demo:clips -- <ids> --open` | Play APROCSA clips into the running server |
| `npm run eval:clips` | Score the APROCSA clips (needs a key) |
| `sh scripts/make-eval-set.sh && node scripts/eval-set.mjs` | Make and score the 19-case synthetic eval set (results in `data/eval/`) |
| `npx tsx scripts/check-mock.ts`, `node --experimental-strip-types <file>.check.ts` | Self-checks (`*.check.ts` in `src/lib/ai`, `src/lib/gesture`, `src/lib/glasses/sim`) |

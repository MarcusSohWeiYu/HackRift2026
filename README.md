# Voca

AI smart glasses that help stroke survivors with aphasia speak. HackRift 2026. See [docs/SPEC.md](docs/SPEC.md).

## Run (localhost only, D-012)

```bash
npm install
cp .env.example .env.local   # optional: add GEMINI_API_KEY, ELEVENLABS_API_KEY, ELEVENLABS_VOICE_ID
npm run build && npm start   # http://localhost:3000 (use npm run dev while coding)
```

1. Open the dashboard at `http://localhost:3000`.
2. Open the glasses simulator at `http://localhost:3000/glasses` (button "Simulator" on the dashboard).
3. In the simulator, pick a scenario and press **Tap temple** (Space). Nod (N) or shake (S) to answer.

Without keys the app runs on mock AI answers and the browser voice.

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
- `npx tsx scripts/check-mock.ts`, `node --experimental-strip-types src/lib/gesture/imu.check.ts`: self-checks.

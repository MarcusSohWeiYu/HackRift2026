# DECISIONS: Voca

Append-only. Format: `D-### · date · decision · why · alternatives rejected`.

- **D-001 · Day 1 · Problem:** stroke survivors with aphasia, whose speech is broken but whose intelligence is intact. **Why:** strong Singapore evidence (1 in 3 stroke survivors) and a clear AI role.
- **D-002 · Day 1 · Core interaction:** point + speak fragments → AI gives 3 candidates → nod to confirm → spoken aloud. **Why:** combining two partial signals; the user always stays in control.
- **D-003 · Day 1 · AI:** Google Gemini, server-side only. **Why:** image + audio in one call, multilingual, JSON output.
- **D-004 · Day 1 · Nod/shake from glasses camera motion** (global frame shift), not a face camera. **Why:** the glasses are head-mounted, so no extra camera is needed. **Fallback:** Yes/No buttons.
- **D-005 · Day 1 · No login, sessions or modes.** **Why:** focus on the demo; fewer moving parts.
- **D-006 · Day 1 · Dashboard = exactly 5 panels** (Live view, Heard, AI decision, Confirmation, Spoken). Close-up, metrics, replay, caregiver log and profile editor were dropped. **Why:** focus; avoid confusing the build.
- **D-007 · Day 1 · UI:** shadcn/ui + Tailwind.
- **D-008 · Day 1 · Storage:** local JSON files in `/data` behind a `Store` interface. **Why:** simplest option for a localhost demo. **Note:** Vercel's filesystem doesn't persist, so swap in Vercel Blob/KV or Turso only if we deploy.
- **D-009 · Day 1 · Run on localhost** for the demo (`npm run build && npm start`). Vercel is optional, later.
- **D-010 · Day 1 · TTS:** browser `speechSynthesis`, English and Mandarin. Hokkien is input only.
- **D-011 · Day 1 · Name:** Voca.

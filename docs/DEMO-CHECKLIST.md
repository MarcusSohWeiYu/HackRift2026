# Demo checklist: finals morning (Fri 11 Dec)

## Night before
- [ ] Laptop, 2 phones, speaker, chargers, printed menu (or `/menus` on a second screen), HDMI/USB-C adapter.
- [ ] `git pull` in `~/Documents/Projects/HackRift2026`, `npm ci`, `npm run build` passes.
- [ ] Gemini key has credit: one real turn works with the key (panel ③ badge says **Gemini**, not **Mock**).
- [ ] Backup video of a full turn is on the laptop's desktop and on a phone (F15).

## At the venue (30 min before)
0. Voca speech model (D-063): `npm run demo` (step 1) starts it and prints **Speech model: … ready on mps** (log `/tmp/voca-asr.log`; the first run ever downloads ~3 GB and builds the model). It runs on this laptop, no internet tunnel. `.env.local` has `VOCA_ASR_URL=http://127.0.0.1:8000`. Skipped or failed: Gemini hears instead (panel ② says "Gemini (fallback)").
1. Laptop: `npm run reset-history`, then `npm run demo`. It builds, starts the server on :3000 and prints the phone links.
2. Laptop on the projector, browser full screen (⌃⌘F), zoom 100%: `http://localhost:3000` (dashboard). It fits 1920×1080 and 1280×720 without scrolling.
3. Glasses: laptop webcam tab `/glasses` (main), **or** glasses phone `…:8443/glasses` (worn, for nods).
4. Wheelchair phone: `…:8443/companion`. Tap once to unlock sound. Speaker paired to this phone.
5. Optional: helper phone `…:8443/helper`.
6. One full test turn, then **Reset** (dashboard header). Check the header dot says **Connected**.

## If something fails
| Problem | Do this |
| --- | --- |
| Venue Wi-Fi / Tailscale down | Laptop only: dashboard + `/glasses` (webcam) on the laptop, laptop mic (hold Space), Y/N keys. Use a phone hotspot for internet. |
| Gemini errors, slow, or out of credit (402) | Panel ④ shows **Retry**. If it fails twice: stop the server, `mv .env.local .env.local.off`, `npm start`. Now offline mock (badge says **Mock**). Use `/glasses/test` → scenario **Order teh peng, less sweet** → Tap temple. Say plainly it's the offline mock. Restore with `mv .env.local.off .env.local`. |
| Panel ② says "Gemini (fallback)" but the speech model should be on | Check `/tmp/voca-asr.log`; restart `npm run demo`, or run `npm run asr` in another terminal (~10 s). `curl 127.0.0.1:8000/health` lists the loaded model; it must match `VOCA_ASR_MODEL`. The demo still works on Gemini meanwhile. |
| Mic fails / room too loud | Panel ② → **Upload**, pick a test clip, **Send clip**. The camera picture still goes with it. |
| No camera / webcam blocked | `/glasses/test` (Test bench button in the dashboard header). |
| Nod not picked up | Press **Y** / **N** on the laptop, or Yes/No on the companion. Buttons always work. |
| No sound | Click **Enable sound** in panel ⑤, or tap the companion once. Check the speaker pairing. |
| Stuck on any screen | **Reset** in the dashboard header. Still stuck: Ctrl+C, `npm run demo` again (about 30 s). |
| Everything is broken | Play the backup video. |

## 60-second demo script
Same story as deck slide 9 ("Live demo"): Sam orders **"One teh peng, less sweet, please."** from the drinks menu (`/menus`, or the test bench scenario **Order teh peng, less sweet**).
1. (0 s) "Sam has cerebral palsy. People often can't understand her speech." Point the camera at Teh Peng on the drinks menu: panel ① shows the live view.
2. (10 s) Sam (or the presenter) says "teh… peng… siew…" (less sweet), slurred. Panel ② shows the transcript **without context**: usually broken or wrong.
3. (20 s) Panel ③ (ringed while it works): what the camera sees + the profile give 3 sentences with confidence.
4. (30 s) Panel ④: "Say this?" Shake / press **N** on the first if it's not right, the next one comes up. Nod / press **Y**.
5. (40 s) Panel ⑤: the sentence is spoken out loud in Sam's chosen voice.
6. (50 s) "Nothing is said without Sam's OK. Three No's and Voca asks her to try again." Press **Reset**.

The black ring shows the panel for the step happening now, so the audience knows where to look.

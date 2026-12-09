# Demo checklist: finals morning (Fri 11 Dec)

## Night before
- [ ] Laptop, 2 phones, speaker, chargers, printed menu (or `/menus` on a second screen), HDMI/USB-C adapter.
- [ ] `git pull` in `~/Documents/Projects/HackRift2026`, `npm ci`, `npm run build` passes.
- [ ] Gemini key has credit: one real turn works with the key (panel ③ badge says **Gemini**, not **Mock**).
- [ ] Backup video of a full turn is on the laptop's desktop and on a phone (F15).

## At the venue (30 min before)
0. Voca speech model (D-060): open the Kaggle notebook (`dominictham/notebook88657c55e0`, GPU T4 x2, Internet on) → **Run All**, wait for **✅ Voca ASR live** (~5 min; if it stops after cell 3, run cell 4 then 5). Backup: `Voca_ASR_Server.ipynb` in Google Drive → Colab, T4 GPU, **Runtime → Run all**, approve Drive. Only one of them at a time (same ngrok domain). Leave the tab open. `VOCA_ASR_URL` is already set in `.env.local` / Render. Skipped or failed: Gemini hears instead (panel ② says "Gemini (fallback)").
1. Laptop: `npm run reset-history`, then `npm run demo`. It builds, starts the server on :3000 and prints the phone links.
2. Laptop on the projector, browser full screen (⌃⌘F), zoom 100%: `http://localhost:3000` (dashboard). It fits 1920×1080 and 1280×720 without scrolling.
3. Glasses: USB webcam in a second terminal, `CAMERA="UGREEN Camera" npm run glasses` (main: no browser tab, so the Live view never freezes; close any `/glasses` tab first), **or** glasses phone `…:8443/glasses` (worn, for nods). The `/glasses` webcam tab only as a last resort: keep it visible.
4. Wheelchair phone: `…:8443/companion`. Tap once to unlock sound. Speaker paired to this phone.
5. Optional: helper phone `…:8443/helper`.
6. One full test turn, then **Reset** (dashboard header). Check the header dot says **Connected**.

## If something fails
| Problem | Do this |
| --- | --- |
| Venue Wi-Fi / Tailscale down | Laptop only: dashboard + `/glasses` (webcam) on the laptop, laptop mic (hold Space), Y/N keys. Use a phone hotspot for internet. |
| Gemini errors, slow, or out of credit (402) | Panel ④ shows **Retry**. If it fails twice: stop the server, `mv .env.local .env.local.off`, `npm start`. Now offline mock (badge says **Mock**). Use `/glasses/test` → scenario **Order teh peng, less sweet** → Tap temple. Say plainly it's the offline mock. Restore with `mv .env.local.off .env.local`. |
| Panel ② says "Gemini (fallback)" but Kaggle/Colab should be on | Kaggle/Colab tab: is cell 5 still running? If the runtime disconnected, **Run all** again (same URL). The demo still works on Gemini meanwhile. |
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

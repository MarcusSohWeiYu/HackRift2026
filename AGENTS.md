# AGENTS.md

> `CLAUDE.md` is a symlink to this file, so Claude, Kiro and any other agent read the same instructions. Edit `AGENTS.md` only.

**Voca:** AI smart glasses for people with motor speech disorders (dysarthria, apraxia of speech), e.g. people with cerebral palsy (D-035). The user says what they mean, slurred or broken, and can look or point at things. Gemini combines the audio, the image and the conversation into 3 candidate sentences. Every sentence is checked with the user first (a head movement, or Yes/No as fallback), then Voca speaks it aloud; clear speech skips the check only with the opt-in "Auto-speak clear speech" setting (D-042). A 5-panel dashboard shows judges each step. How to run it: [README.md](README.md).

This is a **HackRift 2026 hackathon build**. Submission is due **Thu 10 Dec (Day 4), 11:00** (team target: 10:30). The goal is a reliable live demo, not production code.

Background: [docs/hackathon-brief.md](docs/hackathon-brief.md) (rules, judging) · [docs/past-hackrift-research.md](docs/past-hackrift-research.md) (past winners, judges).

## Start of every session (do this first)
1. `git pull --rebase` on `main`. Small commits straight to `main` are fine; use a short feature branch (e.g. `F03-pointing`) for bigger or risky work.
2. Read [docs/STATUS.md](docs/STATUS.md): what's done, what's in progress, and who owns what.
3. Read the **last 5 entries** of [docs/WORKLOG.md](docs/WORKLOG.md): recent handoffs and known issues.
4. Read only the [docs/SPEC.md](docs/SPEC.md) sections listed on your feature card. Don't load the whole spec.

## End of every session / before every commit
In the **same commit** as the code:
1. **STATUS.md:** move **your card only** (In progress → Review → Done). Done = its acceptance criteria are met.
2. **WORKLOG.md:** **append** one entry at the bottom using the template at the top of that file. Never edit old entries.
3. **DECISIONS.md:** append an entry if you made a choice others need to know about.
4. Commit message: `F<id>: <what>` for card work (e.g. `F08: nod detection via phase correlation`); `docs: …` / `chore: …` for work not on a card.
5. Merge to `main` often (small PRs). Pull before merging, and resolve STATUS.md conflicts by keeping both sides' rows.

## While working
- One feature card (F##) from STATUS.md at a time, max 2 claimed per person. Claim it (move to **In progress** with `@name` + branch), then commit and push STATUS.md **before** coding.
- **Shared types live in `src/lib/types.ts`.** Don't redefine shapes elsewhere. A type change gets a **⚠ BREAKING** note in WORKLOG.
- Never commit secrets. `GEMINI_API_KEY` goes in `.env.local` only (git-ignored). Keep `.env.example` up to date.
- Gemini is called **server-side only** (`src/app/api/*`), never from client components.
- Demo-safe: every feature needs a fallback (Yes/No buttons for nod, the `/glasses/test` test bench for the camera).

## Key facts (don't re-decide)
Check [docs/DECISIONS.md](docs/DECISIONS.md) before changing any of these, the file layout or data shapes.
- Next.js App Router + TypeScript + shadcn/ui + Tailwind.
- AI: Google Gemini (image + audio in one call, JSON output).
- Two Gemini calls per turn: a context-free transcript first, then the interpreter (D-028). Gemini decides reply vs request itself; the user never picks a mode (D-032).
- Storage: local JSON files in `/data` via `src/lib/store/Store.ts`. No database. `data/history.json` is git-ignored.
- Runs on the laptop (`npm start`) or on Render (`render.yaml`, D-031). No login, sessions or modes; on Render a shared `VOCA_PASSWORD` gate protects the key.
- Prototype camera = laptop webcam on `/glasses` (D-030); Marcus's Hyper glasses can't be used. Phones can stand in for the glasses (`/glasses`, `/companion`, D-033).
- Dashboard = **exactly 5 panels**: Live view, Heard, AI decision, Confirmation, Spoken.
- Head gestures = glasses camera motion (D-024). Gesture mode is a per-person setting the helper picks (D-038): nod/shake (built), tilt hold up = yes / down = no (to build, D-037), or both. Buttons/Y/N always work; a fixed webcam can't see head movement, so use Y/N.
- No Singapore or other local vocabulary in the prompt for now (may return later as optional localisation, D-038); plain English; names come from what's visible (D-036).
- Output is English only (D-020). Voice = Gemini TTS (picked on `/companion`, default Charon) whenever `GEMINI_API_KEY` is set; the device's built-in voice only as fallback when it fails or is slow (D-042, reverses D-027). Approved sentences' voice audio is cached on the phone. No new paid services.

## Commands
```
npm install
npm run dev                  # localhost:3000 (development; only one per folder)
npm run demo                 # build + start + phone links; use this for the actual demo
npm run build && npm start   # same server without the phone link
npm run phone                # https link for phones via Tailscale (phone:off to stop)
npm run reset-history        # empty data/history.json before demos
npm run lint
sh scripts/make-eval-set.sh && node scripts/eval-set.mjs   # 19-case eval → data/eval/
```
Full list: README.md → Scripts.

## Where things live
- [docs/SPEC.md](docs/SPEC.md): what to build (source of truth)
- [docs/STATUS.md](docs/STATUS.md): feature board (cards F00–F17, team split)
- [docs/DECISIONS.md](docs/DECISIONS.md): decision log
- [docs/WORKLOG.md](docs/WORKLOG.md): append-only handoff log
- [docs/RESEARCH-speech.md](docs/RESEARCH-speech.md): aphasia speech datasets and test clips
- [docs/outreach-plan.md](docs/outreach-plan.md): user research plan. Private contacts go in `docs/*.local.md` (git-ignored); the repo is public.
- `src/lib/types.ts`: shared data shapes
- `src/config.ts`: thresholds and tunables (motion thresholds, timeouts)

---

# Coding guidelines

<!-- Source: https://github.com/multica-ai/andrej-karpathy-skills/blob/main/CLAUDE.md -->

Behavioral guidelines to reduce common LLM coding mistakes.

**Tradeoff:** These guidelines bias toward caution over speed, in service of one reliable demo by the deadline. For trivial tasks, use judgment.

## 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:
- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

## 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- No new dependencies without a line in DECISIONS.md.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

## 3. Surgical Changes

**Touch only what you must. Clean up only your own mess.**

When editing existing code:
- Stay inside the **Files** listed on your card. If you must touch another claimed card's files, keep it minimal and note it in WORKLOG.
- Don't "improve" adjacent code, comments, or formatting.
- Don't refactor things that aren't broken.
- Match existing style, even if you'd do it differently.
- If you notice unrelated dead code, mention it - don't delete it.

When your changes create orphans:
- Remove imports/variables/functions that YOUR changes made unused.
- Don't remove pre-existing dead code unless asked.

The test: Every changed line should trace directly to the user's request.

## 4. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:
- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

A check can be a test, a script (e.g. `node scripts/eval-set.mjs`) or a manual demo step. The card's acceptance criteria are the success criteria.

For multi-step tasks, state a brief plan:
```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.

---

**These guidelines are working if:** fewer unnecessary changes in diffs, fewer rewrites due to overcomplication, and clarifying questions come before implementation rather than after mistakes.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

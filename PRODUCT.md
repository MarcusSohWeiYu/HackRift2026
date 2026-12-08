# Product

<!-- impeccable:product-schema 1 -->

_Inferred from docs/SPEC.md and the team's brief on 2026-12-07; updated to the build on 2026-12-08. Facts marked (inferred) are unconfirmed._

## Platform

web

## Stack
Next.js 16.5 App Router + TypeScript + Tailwind + shadcn/ui (DECISIONS D-007, D-018). Runs on the laptop (`npm run demo`) or on Render (D-031). Vercel is rejected (D-012).

## Users
- **Wearer:** a stroke survivor with aphasia (persona: Mr Lim, 68, based on Dom's girlfriend's grandfather; SPEC §2.0). Uses a wheelchair and is physically weak. Understands well, can point, nod and shake, but speech comes out mumbled and fragmented. Speaks Singlish with Mandarin and Hokkien food terms; Voca answers in English only (D-020).
- **Room:** HackRift 2026 judges watching the dashboard on a projector during a 5-minute pitch, and the team operating it. (inferred: the dashboard's real audience is the judges, not the wearer.)
- **Open:** the team may change the target user (for example to people with cerebral palsy). Not decided as of 2026-12-08.

## Product Purpose
Voca combines what the wearer points at with the broken words they say. Clear speech is said straight away. Otherwise it offers its best sentence privately ("Say this?"), waits for Yes or a nod, then says it aloud. Success: the right sentence spoken within a few seconds, and judges understanding each step.

## Positioning
Two partial signals (pointing + fragments) combined by multimodal AI, always confirmed by the wearer before a guess is spoken.

## Operating Context
Live demo at SIT Punggol on a projector, read from the back of a room. The wearer is seated, as in a wheelchair, at a printed hawker menu. The laptop webcam on `/glasses` stands in for the glasses camera (D-030); phones can too (`/glasses`, `/companion`).

## Capabilities and Constraints
- Dashboard with exactly 5 panels (D-006). No login, sessions or modes; a shared password on Render only.
- Gemini called server-side only. Mock answers and no voice when no key is set.
- A guess is never spoken without confirmation (D-026, D-034).

## Brand Commitments
- Name: Voca.
- Use default shadcn colours for now (user, 2026-12-07).

## Evidence on Hand
- Singapore stroke and aphasia statistics in docs/SPEC.md §1.2.
- Synthetic eval: 19 cases, about 14–16 correct at #1, ~3.4 s (D-032, D-034). Synthetic voices, not real patients.
- APROCSA clips from real people with aphasia: docs/RESEARCH-speech.md.
- No user quotes yet; see docs/outreach-plan.md. Do not fabricate them.

## Product Principles
1. The wearer always chooses; AI only proposes.
2. Show the reasoning so a stranger understands it in seconds.
3. Demo reliability beats features: every step has a fallback.

## Accessibility & Inclusion
Projector-readable: text ≥ 28px except labels, high contrast. English output only (D-020).

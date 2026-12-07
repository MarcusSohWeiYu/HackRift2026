# Product

<!-- impeccable:product-schema 1 -->

_Inferred from docs/SPEC.md and the team's brief on 2026-12-07. The user asked me to proceed without an interview; facts marked (inferred) are unconfirmed._

## Platform

web

## Stack
Next.js App Router + TypeScript + Tailwind + shadcn/ui (DECISIONS D-007). Must build on Vercel; demo runs on localhost.

## Users
- **Wearer:** a stroke survivor with aphasia (persona: Mr Lim, 68, based on Dom's girlfriend's grandfather; SPEC §2.0). Uses a wheelchair and is physically weak. Understands well, can point, nod and shake, but speech comes out mumbled and fragmented. Uses Singlish, Mandarin, Hokkien food terms.
- **Room:** HackRift 2026 judges watching the dashboard on a projector during a 5-minute live pitch, and the team operating it. (inferred: the dashboard's real audience is the judges, not the wearer.)

## Product Purpose
Voca combines what the wearer points at with the broken words they say, offers 3 candidate sentences, waits for a nod, then speaks the sentence aloud. Success: the right sentence spoken within a few seconds, and judges understanding each step.

## Positioning
Two partial signals (pointing + fragments) combined by multimodal AI, always confirmed by the wearer's nod before anything is spoken.

## Operating Context
Live demo at SIT Punggol on a projector, read from the back of a room. The wearer stands at a printed hawker drinks menu. A glasses simulator (/glasses) stands in until the real glasses are integrated.

## Capabilities and Constraints
- Single page dashboard with exactly 5 panels (D-006). No login, sessions or modes.
- Gemini called server-side only. Mock answers when no key is set.
- Nothing is spoken without confirmation.

## Brand Commitments
- Name: Voca.
- Use default shadcn colours for now (user, 2026-12-07).

## Evidence on Hand
Singapore stroke and aphasia statistics in docs/SPEC.md §1.2. No user quotes or eval results yet; do not fabricate them.

## Product Principles
1. The wearer always chooses; AI only proposes.
2. Show the reasoning so a stranger understands it in seconds.
3. Demo reliability beats features: every step has a fallback.

## Accessibility & Inclusion
Projector-readable: text ≥ 28px except labels, high contrast. English and 中文 output.

# Product

<!-- impeccable:product-schema 1 -->

_Inferred from docs/SPEC.md and the team's brief on 2026-12-07; updated to the build on 2026-12-08. Facts marked (inferred) are unconfirmed._

## Platform

web

## Stack
Next.js 16.5 App Router + TypeScript + Tailwind + shadcn/ui (DECISIONS D-007, D-018). Runs on the laptop (`npm run demo`) or on Render (D-031). Vercel is rejected (D-012).

## Users
- **Wearer:** a person with a motor speech disorder (dysarthria or apraxia of speech), main persona an adult with cerebral palsy (D-035; SPEC §2). Understands everything and knows what they want to say, but speech is slow and slurred. Often has limited or unsteady hand control, so answers with head movements; buttons are the fallback, often for a carer. Plain English, no local vocabulary (D-036).
- **Room:** HackRift 2026 judges watching the dashboard on a projector during a 5-minute pitch, and the team operating it. (inferred: the dashboard's real audience is the judges, not the wearer.)

## Product Purpose
"Voca helps people with CP be understood, and never speaks a guess they haven't approved." Core value: independence, speaking for themselves with strangers (everyday errands such as ordering food first; clinics, government counters and workplaces later, once accuracy and privacy are ready). Voca combines the wearer's slurred or broken speech with what they look or point at and what was just said. It offers its best sentence privately ("Say this?"), waits for a Yes (a nod or head-up hold, whichever the helper set, or a button), then says it aloud. Success: the right sentence spoken within a few seconds, and judges understanding each step.

## Positioning
Unclear speech plus context (what's in view, what was just said) combined by multimodal AI, always confirmed by the wearer before a guess is spoken. Unlike Voiceitt (US$50/month): no subscription, no voice training, uses the scene and the conversation, checks before speaking. Unlike Ray-Ban Meta (from S$629): built for slurred speech, and planned as a ~US$50 clip-on for the person's own glasses (not built yet).

## Operating Context
Live demo at SIT Punggol on a projector, read from the back of a room. The wearer is seated, as in a wheelchair, at a printed drinks menu. The laptop webcam on `/glasses` stands in for the glasses camera (D-030); phones can too (`/glasses`, `/companion`).

## Capabilities and Constraints
- Dashboard with exactly 5 panels (D-006). No login, sessions or modes; a shared password on Render only.
- Gemini called server-side only. Mock answers and the phone's built-in voice when no key is set.
- A guess is never spoken without confirmation (D-026); "Auto-speak clear speech" is opt-in (D-042).

## Brand Commitments
- Name: Voca.
- Use default shadcn colours for now (user, 2026-12-07).

## Evidence on Hand
- Cerebral palsy and dysarthria statistics in docs/SPEC.md §1.2 (check the originals before quoting).
- Synthetic eval: 19 cases, 13–15 correct at #1 without local vocabulary, ~3.5 s (D-036). Synthetic voices, not real people.
- Real dysarthric speech: about 4 of 12 correct in an early informal test with the default model (D-040); TORGO results in D-041. Not yet tested with a real user with CP.
- No user quotes yet; see docs/outreach-plan.md. Do not fabricate them.

## Product Principles
1. The wearer always chooses; AI only proposes.
2. Show the reasoning so a stranger understands it in seconds.
3. Demo reliability beats features: every step has a fallback.

## Accessibility & Inclusion
Projector-readable: text ≥ 28px except labels, high contrast. English output only (D-020).

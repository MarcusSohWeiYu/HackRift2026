# Voca: user research outreach plan

Goal: on **Wed 9 Dec**, hear from people with cerebral palsy (CP) or other motor speech disorders (dysarthria, apraxia of speech), their carers, or speech therapists, and **record the conversation with consent**. Feedback by Wed night can still go into the Thu 10 Dec 11am submission. Feedback on Fri can only go into the pitch. Target user: D-035.

We also want **one real person's story** for the pitch, to replace the draft persona in SPEC §2.1. Only with their written permission.

The repo is public, so private people's contact details live in `docs/outreach-contacts.local.md`, which is gitignored. Organisation contacts below are public; check them before calling.

## Who to contact, in order

Tick each one off and note the reply.

| # | Who | Why | Channel | Sent | Reply |
|---|---|---|---|---|---|
| 1 | Cerebral Palsy Alliance Singapore (CPAS) | Speech therapy team for children and adults with CP; fits communication devices. Best fit. | Call 6585 5600, hqadmin@cpas.org.sg or the cpas.org.sg/contact form (checked 9 Dec 2026) | [ ] | |
| 2 | SPD (disability services, therapy for adults) | Adults with physical disabilities, including CP | spd.org.sg contact page | [ ] | |
| 3 | SIT Year 3 Speech and Language Therapy students | Trained in dysarthria and apraxia; reply fast; at SIT Punggol | Telegram/WhatsApp (contacts in `outreach-contacts.local.md`) | [ ] | |
| 4 | Stroke Support Station (S3) / SNSA | Stroke survivors with dysarthria (our second group) | S3: 6473 3500, info@s3.org.sg. SNSA: +65 8125 1446, contact@snsa.org.sg | [ ] | |
| 5 | Backup: SIT Speech and Language Therapy faculty | Expert view if nobody else replies | https://singaporetech.edu.sg/undergraduate-programmes/speech-and-language-therapy | [ ] | |

Also ask the team's own networks: anyone who knows a person with CP or dysarthria willing to try it for 15 minutes.

## Message A: organisations

> Hi! I'm Jeff, a student on a team at HackRift 2026, a hackathon in Singapore. We're building **Voca**, a prototype for people whose speech is hard to understand, such as people with cerebral palsy or dysarthria. They speak as they normally would, and can look or point at what they mean. The AI works out the clear sentence, checks it with them by a small head movement, and then says it aloud.
>
> We'd love to hear from people who live with this every day, so we build the right thing. Could we have **15–20 minutes** tomorrow, **Wed 9 Dec** (any time), with a person with CP or dysarthria, a carer, or a speech therapist? Friday 11 Dec also works.
>
> A short chat is great, and a quick hands-on try is even better. We're happy to come to you, or do it by phone or video call. With permission, we'd like to record the conversation so we quote people correctly. Anyone can say no to recording, or stop at any time.
>
> Thank you! Jeff, +65 XXXX XXXX

## Message B: SIT speech therapy students

> Hi! I'm Jeff, a student on a team at HackRift 2026. We're building **Voca**, a prototype for people with dysarthria or apraxia of speech, for example from cerebral palsy. They speak normally (slurred or slow), and the AI uses what they're looking at and what was just said to work out the clear sentence. They confirm it with a head tilt, and then it's spoken aloud.
>
> Could we have a **15-minute video call** tomorrow (**Wed 9 Dec**) or Fri 11 Dec? We'd mainly like to ask:
> - Who would this help, and who wouldn't it help?
> - Is a head tilt (up = yes, down = no) realistic for people with CP? What about involuntary movements?
> - What would make a wrong guess harmful?
>
> If you know a clinic or supervisor that works with CP or dysarthria, an introduction would be amazing too. Thank you!

## Before any session

- [ ] App runs without the laptop (Render deployed, tested on mobile data), or accept that it's a chat only.
- [ ] Phone charged, power bank, hotspot. A second phone or recorder for audio.
- [ ] Three tasks, under 2 minutes each: order a drink from a printed menu, answer a yes/no question, answer "How was lunch?"
- [ ] Large-print Yes/No cards, so people can answer without talking or by looking at one.
- [ ] One-page consent sheet in simple words, with a tick box for each:
  - [ ] we can **audio-record** the conversation
  - [ ] we can **quote** what you said (with or without your name)
  - [ ] we can **use your story** in the pitch (with or without your name)
  - [ ] speech and photos from the app go to Google Gemini
  - you can stop any time. Signed by the person (or with a carer's help) and the carer if present.
- [ ] Reset the app's history before and after.
- [ ] No real faces or voices in the demo video or pitch without written permission.

## Questions to ask

- **Therapists and students:**
  - Who would this help, and who wouldn't it help? (severity, type of CP, apraxia vs dysarthria)
  - How many of your adult clients are partly understandable, and how many use a device?
  - Can they point? How steady is their head control? Is "hold the head up for yes, down for no" realistic? Nod vs tilt?
  - What would make a wrong guess harmful? Does checking first feel respectful or patronising?
  - Would they wear glasses with a camera?
- **People with CP or dysarthria (use Yes/No cards if easier):**
  - When is it hardest to be understood? With whom?
  - What do you use today? What's annoying about it?
  - After trying it: was the sentence right? Was the head tilt easy? Would you use this?
- **Carers:** When does communication break down most? How often do you speak for them? Would they want that?

## During and after

- One person runs the session and the other writes notes: was the guess right, how many tries, how easy the head tilt was, and anything said word for word.
- Keep recordings off the public repo (put them in `data/datasets/`, which is git-ignored, or a private drive; never commit them).
- Same evening: write the top 3 findings, best quotes and (if permitted) the person's story into the pitch and submission docs, and into SPEC §2.1 and §12.2. Only use quotes and names with the person's permission.
- With permission, add recordings to the eval set (F13) as real dysarthric speech.

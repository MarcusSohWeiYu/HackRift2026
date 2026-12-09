# Interview transcript: SIT speech therapy students (Wed 9 Dec 2026)

- **Who:** two Year 4 SIT Speech and Language Therapy students, called **Student A** and **Student B** here. Their names are in `names.local.md` (git-ignored).
- **Team:** Marcus (lead), Jeff, Dom, Caitlyn (joined remotely).
- **Format:** online call, planned for 15 minutes, ran longer with their permission. **They agreed to the recording.** We did **not** explicitly ask whether we could quote them or use clips, so ask before putting names, quotes or video in the pitch or demo video.
- **Edits:** this is a lightly cleaned version of the auto-transcript. Filler words, crosstalk and garbled lines are removed, and the wording is otherwise kept as it was said. Small talk before and after the call is left out.
- Summary of findings: [2026-12-09-slt-students-summary.md](2026-12-09-slt-students-summary.md)

---

## Introductions

**Marcus:** I'm Marcus, the one who contacted you both. These are my teammates, Dom and Jeff. We're Year 1 Applied Computing students. We're building a product to solve a certain issue; we'll go through that more. Would you like to give a quick introduction of yourselves?

**Student A:** Currently in Year 4, speech therapy. We're doing a thesis on swallowing in the elderly.

**Student B:** I'm also a Year 4 speech therapy student.

**Marcus:** Before I go on, is it okay if the meeting is recorded?

**Student A:** Yeah, sure.

## The problem

**Marcus:** From your experience working with people with speech impairment, what do you feel are their hardest communication moments? Ordering food, telling a nurse or doctor something?

**Student A:** Is your project specifically on cerebral palsy or in general?

**Marcus:** Targeting cerebral palsy, but if your experience isn't in that, that's okay. We're trying to keep the product inclusive.

**Student B:** I think it depends on the severity of their speech impairment, and whether there are other complicating factors. With cerebral palsy, it's not just their speech that's affected but also their motor movements. Usually people with speech impairments use devices to help them communicate. There's **low tech**, like a communication book where they point to symbols for what they want to say. And there's **higher tech**, like iPads or devices that use **eye gaze**, where they can press out what they want to say. But for children with cerebral palsy, it might be more difficult to do the pressing or use other equipment compared to people without motor difficulties.

**Caitlyn:** For eye gaze, what's the minimal movement most of these patients can do? We want to make it as easy as possible to use.

**Student A:** Your whole body can be paralysed and only your eyes move, and you can still use it. There are many types; search "alternative and augmentative communication", **AAC**. That's what people with speech impediments use in general, low tech and high tech.

**Student A:** The high-tech part is a bit difficult to use sometimes, especially for someone not so familiar with technology; it may not be intuitive to learn. With children, the difficult part is they may not understand the use of the device.

**Marcus:** Have you worked with a specific patient who wasn't understood? What happened, and what did the patient do to help you understand?

**Student A:** At my last placement, in a hospital, there was an uncle. His isn't a speech problem, it's a language problem, but they use the same kind of device. He had a stroke and has language difficulties, so the words are stuck in his head. He uses a lot of gestures instead. If he wanted the fan on, he'd point at the fan and then at the switch.

**Caitlyn:** That's like aphasia. Our initial idea was to target patients with aphasia.

**Marcus:** When he pointed at things, could the caregivers understand what he wanted?

**Student A:** Yes, the wife understood him quite well, because she knows him well enough, especially for simple things like requesting food, water, more. Easier-to-express things are easier for caregivers to understand. But **emotions, how he's feeling, he couldn't really get out, and it got to the point where he would actually cry.**

**Marcus:** So emotionally it really impacts them.

**Student A:** Definitely, especially for adults. Children also, but adults used to be able to talk and now they can't, so it affects them quite a bit.

**Marcus:** Would it improve their confidence if a device, say glasses with tech built in, tried to understand what they want and said it to people around them through a speaker? We give them a voice.

**Student B:** I think it would help, but you need to factor in the population you're building it for. If it's glasses, only the wearer can see what they're doing, so it's not so intuitive for children or older people not familiar with technology. Think about how you'll teach them to use it. And people with aphasia who can still use their voice, where it's just jumbled inside and they have difficulty finding words, the speaker might not be so useful for them. **Maybe have an on-off function for the speaker.**

*(Marcus asks to extend past 15 minutes; they agree.)*

**Marcus:** For people with CP, the best solution is not having CP, which isn't doable. Second best is something like Neuralink. What's the third best thing that would help significantly? A painful problem nobody has solved yet, or a solution that's too expensive? Or are the pain points already tackled?

**Student A:** My previous placement was at a school for kids with CP. A lot of them use iPads and are taught eye gaze. But **eye gaze devices are very, very expensive**, so the school loans them and **they can only use the device in school.** Kids with CP also have a lot of medical complications, so it's already expensive in general, and a device adds on. **An eye gaze device can be a minimum of 10 to 20k.**

**Marcus:** Is it better to build something that understands them through what they see, like what they point at when ordering kopi, or something that looks at their eyes?

**Caitlyn:** I assume there's already a solution for eye tracking, which is very expensive.

**Student A:** With eye gaze, you have an iPad with an eye-tracking sensor below it. **Every time you use it, you have to calibrate first.** The person has the iPad in front of them, with words on the screen, and uses their eyes to select words and piece together sentences.

**Marcus:** So it takes a while to form a sentence?

**Student A:** It depends on how well they use it. **A sentence of maybe ten words, if you're new to it, can take a few minutes.**

**Caitlyn:** From photos, it's mounted on the wheelchair, and nothing is attached to the patient. So in terms of comfort, eye gaze is already quite intuitive.

## Demo and feedback

**Caitlyn:** Our idea is to compress it into glasses, with something like augmented reality. Instead of an iPad, it's in the glasses.

**Marcus:** It's glasses similar to the Meta Ray-Bans, with AI and vision on what they're pointing at. Some CP patients can speak but have slurred speech. In their mind they'd say "I want an iced lemon tea", but it comes out slurred. We combine the speech and what they're pointing at, show three options, for example "I want to turn the fan off" or "turn the fan higher", and they **nod** to confirm. Then the speaker says it out loud for them. It's hands-free, and cheap to build compared to current technology. What do you think?

**Student A:** If you're targeting **people who still have their speech intact, and it's just that the speech isn't so clear anymore, this can work.** There's something similar as an app, I think from Google. The person with slurred speech records a set of phrases, then the AI interprets their speech and says the phrase out in a clear manner.

**Marcus:** But that app has no vision to see what the user is pointing at. Wouldn't it be less accurate without that extra input?

**Student A:** So the glasses are on the person using it?

**Marcus:** Yes, a camera on the glasses, a point-of-view camera. It tracks what they look and point at, plus what they say.

**Student B:** Pretty good idea. But if they want to communicate things outside pre-selected, built-in text, that might be impossible?

**Marcus:** It's not built-in text, it's free speech. Based on what they say and what they point at, it predicts the three best sentences.

**Student B:** So they look at the table, point at the water bottle, three options pop up on the glasses and they select one, like multiple choice. **What if none of the options are right?**

**Marcus:** They shake their head, and we rerun the flow and show new options.

**Caitlyn:** It could be frustrating if they have to shake their head a lot. So we'd also give caregivers access to input the patient's common phrases, to help the model predict what they're trying to say.

**Student B:** So it would be glasses plus an app the caregiver can access, to customise the patient's common phrases?

**Caitlyn:** That's the plan. The hardware connects to the app. The vision part could be saved in the app to train the model better, and caregivers could monitor.

**Student B:** What if they can't gesture? If they don't have speech, can't gesture, only eye gaze, how will they communicate? That's the reality for some of our patients.

**Marcus:** That wouldn't be our target user group. That's why we're trying to find a specific target group.

**Caitlyn:** One idea: if the patient focuses on an object for one to two seconds, the model could suggest options. But we were focusing more on children with CP who can speak a bit. We'll think about it.

## Advice

**Student B:** Think more about what your target audience is. That will help you narrow down exactly the functions you want on the device. And keep looking up what AAC options are on the market; it'll help you pinpoint the gaps and what's already been done.

**Marcus:** How would you suggest we find the specific user group? We're having a hard time.

**Student B:** Be familiar with the symptoms of the target audience. People with CP have speech impairments, motor impairments, all these things, and your device has to factor that in. And how severe? Someone who can't move at all, no speech, no gestures, is a much more severe case than a kid with slightly slurred speech who can still gesture, even if not precisely. Or people after a stroke.

**Student A:** Consider speaking to people who have CP and are currently using devices. There's an organisation in Singapore for AAC users called **ISAAC Singapore**. They do a lot of outreach and share information about people who use alternative communication devices. It's volunteer-run; you can DM them on Instagram or email them.

**Marcus:** Thank you so much for giving us extra time.

---

## Team debrief (after the call)

- **Target user:** people with limited motor ability who can still move a bit, with a speech impairment but able to mumble small words. **Not** people who can't speak at all. They must be able to see and point.
- **No eye tracking.** Just the forward-facing camera, like Meta glasses.
- **Caregiver app:** when the AI makes a mistake, the caregiver logs the correction, and future predictions check past mistakes and fixes first (a RAG-style approach).
- **Demo video:** include interview snippets to show the idea was validated. *(Needs the students' permission first; see the note at the top.)*

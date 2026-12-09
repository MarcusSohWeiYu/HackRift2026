# Past HackRift editions: research notes

Collected 2026-12-07. Sources are linked. Anything not confirmed is marked **unverified**.

## The editions

HackRift is SITech Developers Club's flagship hackathon at SIT. Public records show these editions:

| Edition | When | Notes | Source |
| --- | --- | --- | --- |
| HackRift 2022 | 14–16 Oct 2022, virtual, 48 hours | Run by SIT ICT SMC with GovTech. Cash prizes went to Champion, 1st and 2nd Runner-up, plus two special awards. The site shows S$1,500 and S$1,000 amounts. | [2022 site](https://sit-hackrift.netlify.app/), [Book to Play repo](https://github.com/luazhizhan/book-to-play) |
| "GovTech-SIT HackRift 2023" | 2023? | Known only from one finalist's résumé. It may be the 2022 event mislabelled. | [Joel Yee résumé](https://www.joelyee.com/documents/Resume.pdf) |
| HackRift 2024 | ~9–11 Dec 2024 | The club timeline says "HackRift Launch, 2nd major hackathon, 150+ participants, $1k in prizes". | [sitech.sg/about](https://www.sitech.sg/about) |
| HackRift 2025 | 8–12 Dec 2025, SIT Punggol | 106 participants on Devpost, 32 projects on Devpost (41 teams per one finalist), $1,750 in prizes | [Devpost](https://hackrift2025.devpost.com/) |
| HackRift 2026 (this one) | 7–11 Dec 2026 | Hybrid: kickoff on campus, build remotely, finals on campus | [sitech.sg events](https://www.sitech.sg/events), [HackRift 2026 site](https://sitxaws.vercel.app/) |

The two editions before this one, both run by SITech in December, are 2024 and 2025.

## Known winners

No official winners list is public. These placings come from the teams' own repos and portfolios:

| Year | Project | Placing | What it is | Source |
| --- | --- | --- | --- | --- |
| 2024 | ScamSlayer | Won. The placing isn't stated. | A scam-message detector. It uses fine-tuned TinyBERT and DistilBERT text classifiers (scam vs not scam, with a confidence score), a React dashboard with QR-code login, and a Node backend. | [repo README](https://github.com/wnxii/scamslayer-hackrift-2024): "and we won … 11/12/24" |
| 2025 | SgEASE ("Post-Life Admin Platform") | 2nd Runner-Up (3rd of 41 teams) | Guides Singapore families through intestacy and estate admin. Features include asset discovery, OCR on the "Schedule of Assets", auto-generated court-ready documents and an agentic AI chatbot. | [team member's portfolio](https://gnoyihzoen.github.io/), [Devpost](https://devpost.com/software/sgease) |

**Still unknown:** the 2025 Champion and 1st Runner-up, and the rest of the 2024 podium.

Both known winners solved a narrow, painful, Singapore-specific task, with AI doing the core work (classifying scams, reading and filling legal documents). Neither was a general-purpose app.

Other 2024 entries found on GitHub include PhishnLearn (a phishing-awareness tool using transformers and Twilio) and J-TACS. 2022 entries include Book to Play (fair balloting for public sports facility bookings, with Singpass) and ActiveGO.

## HackRift 2025

**Theme:** "Tech for the Community". AI was allowed but not required.

**Submission:** a 3–5 minute demo video and a PDF pitch deck. A repo and a live demo were optional.

**Prizes:** Champion $1,000, 1st Runner-up $500, 2nd Runner-up $250.

**Judging criteria (unweighted):** Impact & Relevance to Theme, Technical Execution & Functionality, Innovation & Creativity, User Experience & Usability, Feasibility & Scalability.

**Workshop partners:** NCS, Workato, AI Singapore, Lovable, Build Learning.

### 2025 judges

| Judge | Role |
| --- | --- |
| Jayne Low | Director of Sustainability, NCS |
| Kim Galant | Head of Professional Services APAC, Workato |
| Keoh Sye Loong | Director of Research Programmes, SIT |
| Ash (Shi Han) Ang | Co-Founder, Build Learning |
| Jeyaraj B. | Director of Data & AI Architecture, Prudential |

Kai Yuan, Sebastian and Jin Kang are also listed, but as hackathon managers.

The panel mixed sustainability, enterprise automation and professional services, research, ed-tech, and data/AI architecture in insurance. Most judges are directors, so expect business-impact and feasibility questions as well as technical ones.

### 2025 winners

Only the 2nd Runner-Up (SgEASE) is confirmed; see [Known winners](#known-winners). Devpost has no winner badges, and no winners post was found. The club's March 2026 post says the 2025 winners co-hosted a vibecoding workshop with GovTech ([sitech.sg events](https://www.sitech.sg/events)) but doesn't name them. The SITech [LinkedIn](https://www.linkedin.com/company/sitech-developers-club/) and [Instagram](https://instagram.com/sitech.developersclub) are the next places to check, but they need a login.

### What 2025 teams built

All 32 projects are in the [project gallery](https://hackrift2025.devpost.com/project-gallery). Grouped by the problem they targeted:

| Area | Count | Projects |
| --- | --- | --- |
| Seniors / ageing | 8 | SilverAgent, SilverCompanionSG, Silver Token, Legacy Connect, GenBridgeSG, Hippo2, ngohhiam, Brainrot Rewired |
| Accessibility / disability | 4 | AccessNowSG, GuideMeSG, AI Eyes, 4thCoffee |
| Healthcare / triage | 2 | triageX, SmartLife Triage Hub |
| Mental health / students | 3 | Talk.io Lumi, ZenFlow, PathFinder |
| Food waste / sustainability | 4 | MakanSave, ByteLabs Food Waste, EcoScan, GiveLocalSG |
| Heat / routing | 2 | Springleaf, Sheltr |
| Community, jobs, other | 9 | Clubit, Project YUNO, Swift Jobs, woomail, RentLah, StepSquad, HawkerEase, SgEASE, Hasslefree |

**Patterns:**
- Almost every project was Singapore-specific. Many names end in "SG" or reference local things like hawkers, S1 Posting and polyclinics.
- Ageing was the most crowded area, with 8 of 32 projects. Without a sharper angle, a team there competes with many look-alikes.
- Several teams used local or sovereign AI. For example, SilverAgent used AI Singapore's SEA-LION.

## HackRift 2026: what's different

Sources: the kickoff slides, the [HackRift 2026 site](https://sitxaws.vercel.app/) and the [club event post](https://www.sitech.sg/events).

- **AI is now required.** The slides say "Meaningful AI functionality is required." In 2025 it was optional.
- **Judging is weighted:** Problem & Impact 25%, Prototype & Technical Execution 25%, Solution & Innovation 20%, Feasibility & Future Potential 15%, Demo & Pitch 15%.
- **UX is no longer a separate criterion** (it was in 2025). It may still be a special award.
- **The motto is "Build less, prove more."** Judges reward one focused, reliable user journey over many half-finished features.
- **Submission is a GitHub repo, a demo video and project documentation.** The repo is now required. It needs readable code and setup steps judges can follow. The documentation should cover decisions, architecture and next steps.
- **Finals:** five minutes of pitch and demo, then two minutes of Q&A. Finalists and running order are announced on Thu 10 Dec evening. The finals are Fri 11 Dec from 09:30 at SIT Punggol, with awards at 15:45.
- **Deadline:** the slides say Day 4 (Thu 10 Dec) by 11am. The website only says "before close". **Go with 11am.**
- **Awards (sources disagree):**
  - The website lists six: Champion, 1st and 2nd Runner-up, Best Pitch & Demo, Best User Experience, People's Choice.
  - The club post lists seven: the top three plus Best Pitch, Most Innovative, Best Use of AI, Best Technical Execution.
  - Confirm with the organisers.
- **Partners:** AWS Student Builder Group @ SIT, Exa, AWS, Kiro, Google, Build Learning, NCS, Singtel, SCS, YouthTech, SIT. The club post also names GovTech.

### 2026 judges

Published 2026-12-09 (event poster; also on the Devpost page). Background from public profiles, checked 2026-12-09. Lines marked "unconfirmed" are our best match, not a fact.

| Judge | Role (poster) | What their public work says they care about |
| --- | --- | --- |
| Jayne Leow | Sustainability Director, NCS | Joined NCS in 2022 to run sustainability programmes (climate action, water efficiency, Singtel group CSR). Posts on #LeaveNoOneBehind and "Company of Good". |
| Yeo Beng Huay | Director, Digital Transformation Governance, GovTech | Leads whole-of-government ICT governance (IM8 policy reform, GRCX). Ex-CIO of Singapore Customs. Interested in whether policies work in practice. |
| Tan Chung Hong | Technical Program Manager, Google | Google Singapore, builds AI systems; won the grand prize at Google Singapore's HelloAI hackathon 2024 (per LinkedIn, unconfirmed match). |
| Varick Lim | Founder, Standard Gen | A Singapore "creative technologist" (software engineer who makes AI videos) by that name may be him; unconfirmed. |
| Ash (Shi Han) Ang | Co-founder, Build Learning | Stanford Learning Design & Technology, class of 2025. Build Learning began as Ang's master's project: "empowers students to stay deeply human". Human-centred design, language learning. |
| Mohamed Hardi | Hon. Treasurer, SCS; COO ASEAN, MISUMI | Ex-Director & CIO, National Heritage Board (serverless, "phygital" museum experiences). Now AI and robotics at MISUMI.AI. |
| Raymond Too | Senior Technical Account Manager, AWS | AWS AI/ML Technical Field Community ("TFC Legend" 2025). Previously at GovTech. Cares about cost, reliability and architecture. |

**Panel shape:** two governance/public sector (GovTech, ex-NHB), two big-cloud engineers (Google, AWS), two founders (ed-tech, creative tech), one sustainability lead. Expect "is it safe and governed", "what does it cost to run" and "did you talk to real users".

## Open questions for the organisers

1. Which award list is final: six awards or seven?
2. Is the deadline exactly 11:00 on Thu 10 Dec, and where do we submit?
3. Who were the 2025 Champion and 1st Runner-up, and the 2024 podium?

# Portfolio migration reference (working notes, not a portfolio)

Moodle is the published portfolio. This file only supports the migration: what the sources say,
where they disagree, and what is still missing. Source of each fact in brackets:

- [F] Figma Make ZIP (`code.zip`, 2026-12-26): `src/data/projects.ts`, `src/data/retro.ts`,
  `src/data/intro.ts`, `src/components/retro/AboutMe.tsx`, `src/imports/pasted_text/project-popup-windows-1.md`
- [P] current portfolio, `index.html` on bloomymarsh.github.io (and `moodle/projects.json`, copied from it)
- [M] the live Moodle courses (ids in brackets)

Nothing below is invented. "Missing" means no source says it.

---

## 0. Decisions from you (2026-12-26)

- Midnight Library becomes a course: "The Midnight Library: Meta Horizon Worlds Creator Academy 2025".
- Generation Girl and GenG ToT become one course, "Generation Girl", with two big sections. Each section has its own WHY/HOW/WHERE/WHAT.
- Digital Divide is a feature article about you. It joins the Cennamo podcast in one course, "My Journey in EdTech".
- Sign Your Name software: Replit, MediaPipe.
- Team sizes: Interstice 4 other writers, Generation Girl you plus 3 part-timers, ASEAN about 5.
- ASEAN is unpublished. Its course says "Coming soon".
- Interstice paper is unpublished and confidential. Nothing from it goes public without your approval.
- Still open: roles for Carbon Catchers, Memory Tree, Pony Park and Midnight Library (your answer came through blank), comment moderation.

## Writing rules for visitor-facing copy (from your instructions and samples)

- Full sentences. No em dashes. No semicolons. Keep commas for lists.
- First person, warm and direct. A rhetorical question is fine to open a problem.
- Plain words. Not poetic in project copy, even though your personal captions are.
- Credit people by name the way your LinkedIn posts do.
- Say what didn't work or isn't known ("it wasn't perfect but I'm proud of it").
- Avoid stacked "not X but Y" contrasts and buzzwords.
- Draft copy lives in `COPY-DRAFT.md`.

---

## 1. Project inventory

| # | Project | In [F] | In [P]/[M] | Depth of source text |
|---|---|---|---|---|
| 1 | Carbon Catchers (AMNH EarthFest 2024) | yes | yes [M 6] | full: 3 paragraphs + team, role, software |
| 2 | The Midnight Library (Meta Horizon Worlds Creator Academy 2025) | yes | **no** | full: 3 paragraphs + role, software |
| 3 | Memory Tree (MIT Reality Hack 2026) | yes | yes [M 5] | full: 3 paragraphs + role, award, software, team 5 |
| 4 | Pony Park (Parsons PlayfulNYC 2026) | yes | yes [M 4] | full: 4 paragraphs + role, awards, software, team 3 |
| 5 | Sign Your Name | yes | yes [M 3] | full: 1 long paragraph + role, software |
| 6 | Generation Girl Curriculum Library | yes (with ToT) | yes [M 15] | full: 3 paragraphs + bullet list in the Figma brief |
| 7 | GenG ToT: STEM Flipped Classroom | yes (inside #6) | yes [M 11] | full: 4 paragraphs |
| 8 | What's in a Footprint? | yes | yes [M 12] | full: 4 paragraphs; the course itself is in this repo (`content/Whats-in-a-Footprint.html`, 12 MB export) |
| 9 | Klub Generasi Maju Booklets | yes | yes [M 10] | full: 3 paragraphs + role, software |
| 10 | E-learning for ASEAN Teenagers: Digital Safety (Plan International) | yes | yes [M 9] | **one sentence** |
| 11 | Addressing the Digital Divide in Indonesia (TC feature) | yes | **no** | 2 short paragraphs; hero is an Unsplash stock photo |
| 12 | Challenges in Educational Game Design (YouTube, Michael Cennamo) | yes | yes [M 7] | **none** ("External project.") |
| 13 | VR + AI in Second-Language Learning (literature review) | title only | yes [M 13] | one sentence [P] |
| 14 | Interstice (card game, MHPSS) | paper title only | yes [M 2], paper [M 14] | 2 paragraphs [P] |

## 2. Where the sources disagree (needs your call)

| Project | [F] says | [P]/[M] says |
|---|---|---|
| Carbon Catchers role | "AR Developer" (highlights) and "AR Game Designer & Developer" (header) | "AR developer (8th Wall, Three.js)" |
| Midnight Library role | "Fullstack Game Developer" and "VR World Builder & Narrative Designer" | — |
| Memory Tree role | "Game Product Manager" and "XR Designer & Experience Designer" | "Game product manager" |
| Pony Park role | "Game Developer" and "VR Game Designer & Hardware Developer" | "Game developer" |
| Sign Your Name software | "Replit, MediaPipe" | text says "vanilla JS, Vite, and TensorFlow.js", MediaPipe |
| Klub Generasi Maju | timeline "2025", title "2026"; "20 eBooks" | "Twenty five-page activity eBooks" (same count) |
| Generation Girl | one project with GenG ToT inside | two courses (15 and 11) |
| Sign Your Name hero alt text | copied from the Meta entry ("Meta Horizon Worlds Creator Academy at Meta HQ") — a copy-paste slip, not to reuse | — |

## 3. Voice notes (from [F] and [P]; your extra writing samples will refine this)

What the existing copy does:

- First person, plain, direct. Short declarative sentences next to one longer explaining one:
  "The premise came from a problem I kept noticing in climate education."
- Leads with the problem or the question, not the output: "What if learning sign language started
  with the most personal thing you know: your own name?"
- Names the reasoning behind a decision and its trade-off: "The timeline stretched partly due to
  funding cycles. Looking back, the extra time allowed us to field-test ideas…"
- Honest about gaps and limits: "I couldn't find the screen recording of the working game, but this
  shows me onboarding a young visitor…"; "Mentors needed much deeper support… That gap directly
  shaped the next project."
- Credits others precisely and doesn't inflate: "I designed and built the Tuna diorama, one of six
  playable experiences"; "Rather than speculating about what the community needed, we were building
  toward something her understanding had already shaped."
- Values the human moment over the tech: "participants began sharing memories of people they had
  lost without being prompted. They were connecting with the emotional premise, not the technology."
- A little warmth and play when the project allows it: "There's something I like about that
  interaction."; "The technical side was probably my favorite problem to solve."
- Recurring idea across projects: moving from individual guilt to systems and collective action
  (Carbon Catchers and What's in a Footprint share the line "produce guilt rather than understanding").

To keep in check when writing new copy:

- [F] leans on "not X, but Y" contrasts in almost every entry, and some paragraphs read as polished
  by an AI brief ("Keep the writing concise, professional, and portfolio-oriented" was your
  instruction to Figma Make). Your own writing samples decide how much of that polish stays.
- No buzzword stacks ("systems thinking, human-centered design") in visitor-facing text unless you
  use them yourself.

## 4. Visual assets for animated covers

Moving footage that exists ([F] `src/imports/`):

| Asset | Project | Size / length | Note |
|---|---|---|---|
| `AMNH.gif` | Carbon Catchers | 25 MB, 1920×1080, 6.9 s | far too heavy as a GIF; as a short MP4/WebM loop about 1 MB |
| `signyourname.gif` | Sign Your Name | 5.8 MB, 1152×648, 17 s | same: convert to a loop |
| `PonyPark.mp4` | Pony Park | 8.7 MB, 43 s ([F] plays it at 2×) | trim to a 6–8 s loop |
| `memorytree.mp4` | Memory Tree | 2.7 MB, 480×480, 35 s | square; trim |
| `Wallpaper.mp4` | the Figma site's desktop wallpaper | 3.5 MB, 17.5 s | homepage background candidate, not a project |

Stills only (a slow pan or a short slideshow of real photos can make these move; no stock):

| Project | Stills in [F] |
|---|---|
| Midnight Library | `meta_hero.png` (1200×630, from Meta's blog), `meta-cover.jpg` |
| Generation Girl | `GG.JPG`, `ggcl-cover.jpg` |
| GenG ToT | `VTT_DAY_1-02414.jpg`, `VTT_DAY_2-03156__845_.jpg`, `VTT_DAY_2-03156__92_.jpg` (6000×3376) |
| Klub Generasi Maju | `klub-hero.jpg`, `petualang-kota.jpg` |
| What's in a Footprint? | `climate.jpg` (source unknown), `W_.png`, `W__.png`; the [F] hero is Unsplash stock — not used |
| ASEAN Digital Safety | logo only (`asean.png`) |
| Digital Divide | `TC.jpeg`, `tc-logo.jpg`; [F] hero is Unsplash stock — not used |
| Cennamo interview | the YouTube video itself |
| Interstice, VR+AI paper | none in [F]; Interstice has the drawn illustration in [P] |

## 5. Mapping into WHY / HOW / WHERE / WHAT

"✓" = the source text covers it; "—" = missing.

| Project | WHY problem | WHY rationale | HOW role | HOW software | HOW team | WHERE (real work) | WHAT impact |
|---|---|---|---|---|---|---|---|
| Carbon Catchers | ✓ climate ed. anchors responsibility on individuals | ✓ teach carbon capture through food chains | ✓ Tuna diorama: movement, collision, animation, gameplay | ✓ 8th Wall, Three.js | ✓ 3 UI/UX, 3 dev, 2 scientists, 1 PM | gameplay GIF, screenshots, TC article (link) | ✓ 2,000+ visitors |
| Midnight Library | ✓ (VR storytelling: feel a choice, not read it) | ✓ | role conflict (§2) | ✓ Horizon World Editor | — | Meta blog (link); no footage of the world | — beyond selection (1 of ~50) |
| Memory Tree | ✓ externalise memories physically | ✓ | ✓ Game product manager (conflict §2) | ✓ Figma, Lovable, Unity | ✓ 5 | video, Devpost, LinkedIn | ✓ Best Design; demo reactions |
| Pony Park | ✓ embodied, nonverbal learning for neurodivergent youth | ✓ haptics as the primary interface | ✓ (conflict §2) | ✓ Unity, Arduino | ✓ 3 | video, Figma deck (embeddable), LinkedIn; `bloomymarsh.github.io/ponypark/` [P] | ✓ Grand Prize, Best of Hardware |
| Sign Your Name | ✓ start sign language with your own name | ✓ | ✓ designer & developer | conflict §2 | — (solo?) | the game itself (signyourname.replit.app) | — |
| Generation Girl | ✓ model hard to scale | ✓ flipped classroom | ✓ long list | LMS (name missing) | — | Notion docs, photos | ✓ 6 curricula, 100+ assets, +34% skills, ~+15% internships |
| GenG ToT | ✓ mentors needed support | ✓ ToT on flipped pedagogy | ✓ 1 of 5 curriculum developers | — | ✓ 5 developers | photos, Instagram | ✓ 2 cohorts × 50 = 100 mentors |
| What's in a Footprint? | ✓ | ✓ Critical Inquiry, EcoJustice | ✓ designer & educator | — (Canva?) | — | the course export in this repo (embeddable), Canva site | — |
| Klub Generasi Maju | ✓ early learning as play | ✓ 3 age levels per book | ✓ writer & designer | ✓ Canva | — (solo?) | Canva eBooks (embeddable if published for embed) | — |
| ASEAN Digital Safety | — | — | curriculum developer | — | — | — | — |
| Digital Divide | thin | thin | "UX Researcher & Designer" [F] — but [F] also calls it "a feature about me" | — | — | TC article (link) | — |
| Cennamo interview | — | — | — | — | — | YouTube (embeddable) | — |
| VR+AI paper | thin | — | — | — | — | — (no paper file) | — |
| Interstice | ✓ [P] | ✓ [P] | — | — | — | Canva poster, Google Slides "How to Play" (embeddable) | — |

## 6. Moodle as it is now

- Moodle 5.3.2 on a free Google Cloud e2-micro (1 GB RAM), behind a Cloudflare Worker. Theme
  `theme_bloomymarsh` (Boost child). Own plugins: `local_bmcatalogue` (public course list),
  `local_bmdemo` (temporary demo learners for SCORM), `local_bmanalytics` (visitor analytics).
- 15 courses (ids 2–16, 16 = your "test"), topics format, guest access, visitors browse as guest.
- Code reaches the server by git push + `install.sh`; content can be changed in the browser as admin.
- Limits that shape the design:
  - **Outbound data is free only to 1 GB a month.** An 8.7 MB video served from Moodle uses that
    up in about 115 views. Heavy media should be served from GitHub Pages (this repo, already
    hosting the portfolio media) or YouTube, not from the server.
  - **Iframes are stripped** from course text by Moodle's HTML cleaner unless "trusted content" is
    switched on site-wide.
  - **Guests cannot post in Moodle forums or rate** (hard-coded in mod_forum). Moodle forums have no
    anonymous mode.
  - From this session I can't open most outside sites (network allowlist), so whether each site
    allows framing (X-Frame-Options/CSP) has to be tested in a browser.

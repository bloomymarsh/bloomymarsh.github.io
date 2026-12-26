# Course copy draft (for review, not published)

Written in your voice from the Figma ZIP, the current site, your LinkedIn posts and your chat answers.
Style rules: full sentences, first person, no em dashes, no semicolons, few commas, not poetic.
`[NEEDED]` means no source says it. Nothing is invented.
Interstice is drafted separately and privately because the paper is unpublished. ASEAN is "coming soon".

---

## Carbon Catchers: AMNH EarthFest 2024

### WHY
**Problem.** Most climate education puts the weight on the individual. It asks you to shrink your carbon footprint and feel bad about your choices. I kept noticing that this makes people feel guilty more than it helps them understand.

**Solution rationale.** Carbon Catchers took another route. The game teaches carbon capture through marine food chains and the animals that depend on them. Visitors learn how the ocean stores carbon by playing a part in it.

### HOW
**My role.** AR Developer. I designed and built the Tuna diorama, which is one of the six playable experiences in the game. I worked on the movement, collision detection, animation and gameplay scripting. In my diorama you guide a tuna to catch flying fish in open water. The hard part was making the ecology readable through play alone. I wanted players to get it without reading a single instruction.

**The software.** 8th Wall and Three.js.

**Team size.** Three UI/UX designers, three developers, two museum scientists and one project manager. The game was a partnership between the Digital Futures Institute at Teachers College, LEAP STC at Columbia Engineering and AMNH. Our lead Eozin Che showed me what education technology in a science museum can offer beyond physical dioramas.

### WHERE
- Gameplay footage (`AMNH.gif`, as a short video loop)
- UI testing screenshot (`AMNH_2.PNG`)
- Photo (`AMNH_3.PNG`), caption: "I couldn't find the screen recording of the working game. This photo shows me onboarding a young visitor and helping them point the phone to start the AR experience."
- Teachers College article (link)

### WHAT
**Impact.** The game ran across six dioramas in the Milstein Hall of Ocean Life during EarthFest 2024. More than 2,000 visitors played it.

---

## The Midnight Library: Meta Horizon Worlds Creator Academy 2025

### WHY
**Problem.** I wanted to know what VR can do for a story that a book cannot. A reader understands the weight of a choice from a description. A player can feel it by living inside the outcome.

**Solution rationale.** I picked Matt Haig's *The Midnight Library* because the whole novel rests on one idea. Every decision creates a different possible life. That idea felt made for a world you can walk through.

### HOW
**My role.** Fullstack Game Developer. I was selected for the Meta Horizon Worlds Creator Academy at Meta's Menlo Park campus. The academy mixed workshops and mentorship with a final showcase. Each of us built and presented an original Horizon Worlds experience. In mine, players teleport between alternate realities by choosing different story paths.

**The software.** Meta Horizon World Editor on Microsoft Windows.

**Team size.** [NEEDED]

### WHERE
- Meta's blog post about the academy (link)
- [NEEDED] Any footage or screenshots of the world itself

### WHAT
**Impact.** The world wasn't perfect but I'm proud of what I ended up with. The academy brought together creators who build for teens and young adults. Our conversations kept coming back to who gets to join this wave of immersive learning. I was happy those questions came from the game builders themselves.

> Check: the Figma site says "approximately 50 creators". Your LinkedIn post says "amongst a hundred people". Which number is right?

---

## Memory Tree: MIT Reality Hack 2026

### WHY
**Problem.** People carry memories they never get to put down. Talking about them is hard and writing about them can feel distant.

**Solution rationale.** We wanted to give people a physical way to hold a memory and then let it go. Moving your body and reflecting on a feeling can strengthen each other when the space is designed with care.

### HOW
**My role.** Game Product Manager. Memory Tree was my first hackathon. I joined MIT Reality Hack 2026 mostly to meet the XR community. I signed up for the Community Track and found a team that ended up shaping the whole direction of the project.

**The software.** Figma, Lovable and Unity.

**Team size.** Five.

### WHERE
- Demo video (`memorytree.mp4`)
- Devpost page (link)
- LinkedIn recap (link)

### WHAT
**Impact.** We won Best Design in the Community Track. The moment that stayed with me happened during the demo. People started sharing memories of loved ones they had lost without anyone asking them to. They were responding to the feeling of the space more than the technology behind it.

---

## Pony Park: Parsons PlayfulNYC Creative Tech Hack 2026

### WHY
**Problem.** Many neurodivergent learners respond better to touch and movement than to spoken instructions. Most learning games still put a screen and words first.

**Solution rationale.** One of our teammates already worked with GallopNYC, an equine therapy organization for neurodivergent youth. Her experience grounded us from day one so we never had to guess what the community needed. That is why we made physical feedback the main interface. The screen is there to support the body.

### HOW
**My role.** Game Developer. We built a horse-riding simulation in one weekend. It pairs a VR game made in Unity with custom Arduino controllers and haptic feedback.

**The software.** Unity and Arduino.

**Team size.** Three.

### WHERE
- Gameplay video (`PonyPark.mp4`)
- Presentation deck on Figma (embed)
- LinkedIn recap (link)

### WHAT
**Impact.** We won the Grand Prize and Best of Hardware. The reactions at the demo told us the idea really landed with people. We left with a much clearer picture of how hardware and immersive tech can support embodied learning. There is still a lot more to explore.

---

## Sign Your Name

### WHY
**Problem.** What if learning sign language started with the most personal thing you know? Your name is one of the first things you learn to write and say. I wondered why it couldn't be one of the first things you learn to sign.

**Solution rationale.** The game is built around the familiar "Hello, My Name Is" sticker. You type your name and then sign each letter back to the camera. Every correct sign snaps a letter onto the sticker. When you finish, your name tag is signed by your own hand. I wanted it to feel more like a game than a learning tool. So it has bold colors, chunky type and a big layout that works on both phones and desktops.

### HOW
**My role.** Game Designer and Developer.

**The software.** Replit and MediaPipe. MediaPipe tracks your hand through the webcam. A custom-trained TensorFlow.js model checks each ASL letter. The technical side was probably my favorite problem to solve. Both models warm up while you are still on the landing screen. That way the game is ready the moment you press Play. A cooldown cuts down on false matches. A five-second fallback keeps you from getting stuck on a hard letter. No data ever leaves your device.

**Team size.** [NEEDED: solo?]

### WHERE
- The game itself (embed of signyourname.replit.app, which needs camera permission inside the frame)

### WHAT
**Impact.** [NEEDED]

---

## Generation Girl

### Part 1. Generation Girl Curriculum Library

#### WHY
**Problem.** Generation Girl ran STEM programs for young women across Indonesia. The model worked well for eager learners but it was hard to scale. My job as Head of Education was to rebuild the teaching system so the program could grow without losing quality.

**Solution rationale.** I moved the program to a flipped classroom model. That one decision changed everything else. We needed a new learning management system and our own instructional videos. We needed complete curriculum packages in English and Bahasa Indonesia. We also needed guides that mentors across the country could actually follow.

#### HOW
**My role.** Head of Education from 2022 to 2024. I procured and set up the LMS. I worked with subject matter experts to design the learning experiences. I led our in-house video production. I wrote the facilitator handbooks, LMS guidelines and logistics SOPs. I hired and trained more than 100 mentors across Indonesia. I also handled grant compliance and reporting for partners including SAP, Rotary International, Sequoia, Temasek and Microsoft.

**The software.** [NEEDED: which LMS?]

**Team size.** Me and three part-timers.

#### WHERE
- Curriculum documentation on Notion (link)
- Program photo (`GG.JPG`)

#### WHAT
**Impact.** We produced six bilingual STEM curricula with more than 100 learning assets. Students improved their technical skills by 34% on average. Internship placement went up by about 15%. The rollout also showed me a gap. Students took to the new model quickly. Mentors needed much more support to understand why it works and how to teach with it. That gap became the next project.

### Part 2. GenG ToT: STEM Flipped Classroom

#### WHY
**Problem.** Knowing the content and knowing how to teach it in a flipped classroom turned out to be two different things. Our mentors needed help with both the why and the how.

**Solution rationale.** So we built a Training of Trainers program on flipped classroom teaching for STEM. We didn't need to teach mentors new subject matter. We wanted to change how they saw their own role in the classroom.

#### HOW
**My role.** One of five curriculum developers. I was the only active woman on the team. I worked alongside four retired women professionals from the tech industry. That mix of perspectives shaped the curriculum in ways a more uniform team probably would not have reached. Generation Girl partnered with the Rotary Foundation, the Rotary Club of Cupertino and Rotary Indonesia to fund and develop the program. We spent about two years designing it. Funding cycles stretched the timeline. Looking back, the extra time let us field-test our ideas and refine the program.

**The software.** [NEEDED]

**Team size.** Five curriculum developers.

#### WHERE
- Workshop photos (`VTT_DAY_1`, two from `VTT_DAY_2`)
- Curriculum developer profile on Instagram (link)

#### WHAT
**Impact.** The final program was a two-day intensive workshop that mixed concepts with hands-on practice. We ran it in two cohorts of 50 mentors each. That makes 100 mentors selected from across Indonesia.

---

## What's in a Footprint?

### WHY
**Problem.** Most environmental education tells students that their lifestyle choices drive the climate. That idea isn't entirely wrong. It tends to make students feel guilty more than it helps them understand. It also pulls attention away from the systems, histories and power structures that shape environmental conditions for most people.

**Solution rationale.** I wanted to help middle school students look further. The curriculum is a hybrid exchange program built on Critical Inquiry. Students investigate local and global environmental issues side by side. They draw on EcoJustice education to move from asking "What did I do?" toward asking "What can we build together?"

### HOW
**My role.** Curriculum Designer and Educator.

**The software.** [NEEDED]

**Team size.** [NEEDED]

### WHERE
- The course itself (embed of the exported course already hosted on GitHub Pages)
- Curriculum website on Canva (embed or link)

### WHAT
**Impact.** [NEEDED] My goal was to give students the tools to think seriously about environmental futures instead of auditing their habits.

---

## Klub Generasi Maju

### WHY
**Problem.** KGM stands for Kejutan Dalam Kemasan, which means "Surprise in the Package". It is Generasi Maju's in-pack collectible for young children in Indonesia. The booklets had to work for children anywhere from birth to five years old.

**Solution rationale.** I wanted each booklet to make early learning feel like play. I also wanted to give parents something to do with their kids instead of something to just hand over. So every eBook grows with the child across five pages. The cover sets the theme. Kenali for ages 0 to 2 introduces the animals, plants and objects of that place or job with big pictures and simple labels. Cari for ages 2 to 3 is a scavenger hunt where parents and children look and point together. Cermati for ages 4 to 5 moves to connecting dots, tracing lines, drawing and writing.

### HOW
**My role.** Book Writer and Designer. I wrote and designed all 20 eBooks. The themes go from adventures in the forest, desert, sea and city to everyday jobs like doctor, teacher, tailor and cashier. I kept the layouts consistent across the series so a child who masters one book can pick up the next.

**The software.** Canva.

**Team size.** [NEEDED]

### WHERE
- The eBooks on Canva (embed if the design is published for embedding)

### WHAT
**Impact.** [NEEDED]

> Check: the Figma site says 2025 for the timeline and 2026 in the title.

---

## My Journey in EdTech

### WHY
**Problem.** In places like Indonesia, good learning opportunities often depend on one person's effort. They rarely come from systems built to make them available to everyone. That pattern is what keeps me in edtech.

**Solution rationale.** My journey started with advocating for more women in STEM. That led me to game development and XR. Over time I became more interested in access and in the systems that make learning possible in the first place.

### HOW
**My role.** I studied in the CMLTD program at Teachers College, Columbia University. A full-ride scholarship from Lembaga Pengelola Dana Pendidikan made that possible. TC Today featured my journey as a student in its yearly edition. None of it would have happened without the Generation Girl team. That is where I met three incredible role models in Tania Soerianto, Tsabita Vera Cyavrilla and Anbita Nadine Siregar.

**The software / Team size.** Not applicable. Replace these two fields with "Where" and "With whom" for this course?

### WHERE
- TC Today feature (link, since the TC site may block embedding)
- Educational Designers United episode with Michael Cennamo (YouTube embed)

### WHAT
**Impact.** Columbians In EdTech introduced me to Michael. In our episode I told him that deciding the winning condition of an educational game can pull us away from the story of the game. It happens when we chase the promise of being engaging. What do more points actually mean? What did the player learn? I try to remember that winning should reflect learning. I see the same problem in the testing systems most schools use around the world.

I hope the feature can inspire more girls from Indonesia to pursue higher education in whatever field they love.

---

## E-learning for ASEAN Teenagers: Digital Safety

Coming soon. This is a large project with Plan International that hasn't been published yet. I worked on it as a curriculum developer with a team of about five.

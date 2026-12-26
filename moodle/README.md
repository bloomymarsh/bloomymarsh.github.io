# Project library (Moodle)

The portfolio at `https://bloomymarsh.github.io/` (GitHub Pages, this repository) is where things
are scattered: the hall, the Gallery of Play, the Library of Curiosity. The project library at
**`https://projects.bloomymarsh.workers.dev/projects/`** is where they are neatly housed: every
project is a Moodle course there. Moodle is the source of truth; nothing in this folder is published
by GitHub Pages (`_config.yml` excludes it).

```
bloomymarsh.github.io (GitHub Pages)
   │ links: "Moodle", "Go to my Moodle", the computer, each "Read more"
   ▼
https://projects.bloomymarsh.workers.dev/projects/   Cloudflare Worker "projects" (free plan)
   │ Workers VPC Service binding MOODLE           (nothing on this path is cached)
   ▼
Cloudflare Tunnel "moodle-gcp" (cloudflared on the server, connecting out over IPv6)
   ▼
Google Cloud e2-micro "moodle", us-central1, Debian 13, no public IPv4
   Nginx (127.0.0.1 only) → PHP-FPM 8.4 → MariaDB 11.8 → Moodle 5.3.2
```

Server setup, costs, the Workers VPC beta and its fallbacks: `deploy/gcp/README.md`.
What was built, tested and when: `deploy/gcp/MIGRATION-LOG.md`.

## Adding or changing a project

Do it in Moodle, signed in as `admin` (`…/projects/login/index.php`):

- **New course:** Site administration → Courses → Add a new course. Put it in *Gallery of Play* or
  *Library of Curiosity* (or a new category). Turn on *Guest access* under Participants →
  Enrolment methods so visitors can open it. It appears on the library's front page at once.
- **Course picture:** Course settings → Course image.
- **Hide a course:** Course settings → Visibility → Hide.
- Nothing in this repository needs editing for any of this.

The six Gallery exhibits on the portfolio link to their courses by id (`js/moodle-config.js`:
`interstice` 2, `sign-your-name` 3, `pony-park` 4, `memory-tree` 5, `carbon-catchers` 6,
`cennamo-interview` 7). Edit that file only if one of those courses is deleted and made again.

## Case study pages

Each project course is one scrolling page: an intro, then four sections (named WHY, HOW, WHERE and
WHAT), then "What would you have done differently?" with the like button and the discussion. There are
no Next buttons. The section names are labels for you while editing: visitors never see them, and the
course index is hidden for visitors.

- **Edit the text:** turn editing on, then edit each section's name and summary. The summary is the
  content. In the HTML view, `<dl class="bm-facts">` makes the Role / Software / Team box and
  `<div class="bm-pair">` puts two pictures side by side.
- **Embeds:** put a link alone in its own paragraph. Links to YouTube, Figma, Canva (view links),
  Google Slides, `bloomymarsh.github.io` and `*.replit.app` become a frame with a Full screen button.
  The plain link stays under it, for browsers or sites that refuse the frame. Other links stay links.
  You can also paste a site's own `<iframe>` embed code into the section's HTML view: Moodle keeps
  iframes in section text, and the theme sizes them to the page. If a site sends
  X-Frame-Options or a CSP that forbids framing, the frame stays blank: use a plain link instead.
- **More case studies:** every file in `moodle/casestudies/` is one course. Optional keys: `category`
  (creates the course when it does not exist yet, e.g. The Midnight Library), `image` (the wall picture),
  `summary` (the wall text), `tags`, and `hide` (courses merged into this one, e.g. GenG ToT into
  Generation Girl: hidden, not deleted). An `<h3>` in a section starts a part and shows in bold in the
  left column. A course tagged `Coming soon` shows no discussion box.
- **Left column:** visitors see the page's headings (each `<h4>` in the sections, then the question)
  as jump links. Add an `<h4>` to a section to give it an entry.
- **Animated cover:** Course settings → Portfolio → *Cover loop (video URL)*. Use a short MP4 on
  GitHub Pages (`https://bloomymarsh.github.io/assets/...`). The course image is the still, shown
  when the video can't play or the visitor asked for less motion.
  A YouTube link works too (add `&t=90` to start at 1:30): the muted player loops in the frame.
  It loads YouTube's player on every wall visit, so keep it to one or two courses. *Frame* (same
  page) pins the traced frame by number.
- **Media:** host pictures and videos on GitHub Pages (`assets/projects/<slug>/`), not in Moodle.
  The server has 1 GB of free outbound data a month.
- **Discussion:** posts are anonymous unless the visitor ticks *Show a name*. Names are not
  checked. Posts appear straight away. Hide or delete one in Site administration → Reports →
  *Project discussion: review posts*. To make new posts wait for review instead, change Site
  administration → Plugins → Local plugins → *Project reactions* → *New posts*. Spam limits: a hidden trap field, at least
  3 seconds on the page, 2–1000 characters, at most 2 links, 3 posts per browser per 10 minutes,
  20 per project per hour.
- **Rebuild a course from the repository** (replaces its sections and deletes its activities):
  `cd / && sudo -u www-data php /opt/bloomymarsh/moodle/cli/seed_casestudy.php --moodle=/var/www/moodle --portfolio=/opt/bloomymarsh --slug=carbon-catchers`

## Visitors

- Visitors never register. They browse as Moodle's guest account. The name they type on the
  entrance says "Hello, Name"; it is not an account or a password. The analytics plugin keeps it
  with a random browser ID for 180 days, as the entrance tells visitors.
- **SCORM activities** (`local/bmdemo`): to track attempts and scores, each visitor who starts a
  SCORM activity gets a temporary *demo learner* of their own (optional display name, no email,
  no password login), enrolled only in that course with the *Demo learner* role (no participant
  list, no other learners' details). Limits: 5 new demo learners per visitor address per hour,
  60 per hour in total. They and their attempts are deleted after 24 hours. Settings: Site
  administration → Plugins → Local plugins → Demo learners.
- **Visitor analytics** (`local/bmanalytics`, admin only): which projects are opened and read. See
  `local/bmanalytics/README.md`.

Site settings the installer sets: `forcelogin` 0, `guestloginbutton` 1, `autologinguests` 1,
`enablemyhome` 1, `defaulthomepage` 0, `frontpage` and `frontpageloggedin` 6 (the course list,
drawn by the theme as the museum wall), `theme` bloomymarsh.

## What is in this folder

```
theme/bloomymarsh/        Boost child theme: museum wall, name entrance, course page
local/bmcatalogue/        public JSON list of visible courses (no login, no cookies)
local/bmdemo/             temporary per-visitor demo learners for SCORM tracking
local/bmanalytics/        admin-only visitor analytics
cli/seed_projects.php     creates the portfolio's courses from projects.json
projects.json             the 12 portfolio projects (6 Gallery, 6 Library), text taken from index.html
worker/                   the Cloudflare Worker and its unit checks
deploy/gcp/               server installer, file list, setup guide, migration log, SCORM test
tools/trace_frames.py     traces the hand-drawn frames from the design mockups
```

### Seeding courses from the portfolio

On the server (it runs once at install; run it again after adding projects to `projects.json`):

```bash
cd / && sudo -u www-data php /opt/bloomymarsh/moodle/cli/seed_projects.php --moodle=/var/www/moodle --portfolio=/opt/bloomymarsh
```

It matches courses by short name. Missing courses are created; existing ones are only moved into
their category and order, so edits made in Moodle are kept. `--update` rewrites existing courses
from `projects.json` (it replaces their summary, image and links).

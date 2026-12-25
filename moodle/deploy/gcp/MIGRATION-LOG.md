# Migration log: Render → Google Cloud + Cloudflare Tunnel

Only results that were actually observed are recorded here. "Not yet run" means not tested.

## 2026-12-18 — audit

- Render (current production, via the Worker): cold start 39 s. Catalogue shows only the six seeded
  projects (course ids 2–7). **"Test 1" and "Test 2" no longer exist**: Render's disk is wiped
  whenever the free service sleeps, so courses made in its admin UI are lost. They cannot be
  restored from Render. Recreate them in the new server (its disk persists).
- Course ids 2–7 are recreated in the same order by `seed_projects.php` on a fresh install.
- Google Cloud: nothing created yet. No credentials in the development environment; all console
  steps are done by the owner (README.md, steps A–C).

## 2026-12-18 — built and tested locally (Moodle 5.3.2, PostgreSQL 17, PHP 8.3)

These ran on a local copy, not on Google Cloud. The local stand-in for Cloudflare runs the real
Worker module and plays the VPC binding with a plain HTTP connection.

| Check | Result |
|---|---|
| `local_bmcatalogue` lists the 6 visible courses with category, summary, image, URL | pass |
| New visible course appears on the next request; hidden course and course in hidden category never appear | pass |
| `ETag` + `If-None-Match` → 304; `Cache-Control: no-cache`; no session cookie set | pass |
| CORS header only for `https://bloomymarsh.github.io`, not for another origin | pass |
| Course images (`pluginfile.php/.../overviewfiles/...`) load without login | pass (200 image/jpeg) |
| SCORM 1.2 test package: two browsers → two demo learners, attempt 1 each, scores 80 and 40, grades 80 and 40 | pass |
| Demo learners cannot sign in with a password (`authenticate_user_login` refused) | pass |
| Demo learner: admin pages, course settings, participants list, other grades → refused | pass |
| Rate limit: 3rd demo from one address in an hour refused; another address still allowed | pass |
| Expiry task: users, enrolments, SCORM attempts and grades of expired demo learners all deleted | pass (0 left) |
| Through the Worker: admin sign-in; `MoodleSession` HttpOnly, path `/projects/` | pass |
| Through the Worker: Moodle records the Worker-supplied visitor IP; client-sent `X-Forwarded-For: 6.6.6.6` ignored | pass |
| Worker routing unit checks (`node moodle/worker/projects-router.test.mjs`) | pass |
| `install.sh` on Debian 13 | run on 2026-12-25 (see below) |
| Anything through the real tunnel / Workers VPC | run on 2026-12-25 (see below) |

Local-only difference: the local test needed `$CFG->reverseproxy = true` because the stand-in listens
on a different port from PHP. The real server does not use it.

## 2026-12-25 — Google Cloud server built; real path tested

Resources (all created by the owner in the consoles):

- Google Cloud project `bloomymarsh-moodle`, free trial billing account (trial ends 2027-03-26).
  Budget `moodle-1usd`: $1/month, alerts at 50/90/100 % actual and 100 % forecast; promotional
  (trial) credits excluded so real charges alert, free-tier credits included.
- VPC `moodle-net`, subnet `moodle-us-central1` (10.10.0.0/24, external IPv6), one firewall rule
  `allow-iap-ssh` (35.235.240.0/20, tcp:22). Google also created the `default` network when the
  Compute Engine API was enabled; it is unused.
- VM `moodle`: e2-micro, us-central1-a, Debian 13, 30 GB standard persistent disk, internal
  10.10.0.2, external IPv6 only, no external IPv4, no snapshot schedule, no Ops Agent.
  Console estimate $6.11/month before the free tier.
- Cloudflare Tunnel `moodle-gcp` (b6ffe294-ecd1-4f2b-9a24-88c39fa1975a), 4 connections over
  IPv6 (QUIC) to Chicago.
- Workers VPC Service `moodle-gcp` (01a2ab9f-3284-7381-a192-b723afa2cd39): http, 127.0.0.1:80.
- Worker `projects`: new code with binding `MOODLE` → that service and `DEFAULT_ORIGIN=render`;
  `MOODLE_ORIGIN`, `ORIGIN_KEY`, `PORTFOLIO_URL` kept. Previous version for rollback:
  `a840f5b4-e1dc-4391-b28e-09849e4597e3`.

Versions on the server: Moodle 5.3.2, PHP 8.4, MariaDB 11.8.9, nginx 1.26.3.

Installer bugs found on the real server and fixed (all pushed):

1. Debian 13 mounts `/tmp` in RAM (~500 MB here): the Moodle unpack ran out of space → unpack in `/var/tmp`.
2. `www-data` CLI calls could not `chdir()` back to the SSH user's home (warning) → script runs from `/`.
3. A rejected admin password stopped the script → it asks again.
4. Re-runs reset `config.php` to root-only → kept readable by `www-data`.
5. `systemctl reload nginx` could not move off the stock `0.0.0.0:80` → restart.
6. The tunnel token was saved with extra pasted text ("token is not valid") → the installer keeps only the token.

Results through `https://projects.bloomymarsh.workers.dev` with the test switch (`bm_origin=gcp`):

| Check | Result |
|---|---|
| Worker → Workers VPC → Tunnel → nginx → Moodle | pass (pages ~0.4 s) |
| Default visitors still on Render | pass (home 200) |
| Catalogue: 6 courses, ids 2–7, same as before | pass |
| Course overview image | pass (200 image/jpeg) |
| Admin sign-in and Site administration (owner, in a browser) | pass |
| `MoodleSession`: HttpOnly, Secure, path `/projects/` | pass |
| No caching: pages `no-store`, catalogue `no-cache` + ETag, no `cf-cache-status` | pass |
| SCORM 1.2 test course (8, cmid 12): two visitors → two demo learners, attempt 1 each | pass |
| Scores 80 / 40 stored (`passed`); grades 80 / 40, one per learner | pass |
| Demo learners refused grader report, participants, Site administration, course editing | pass |
| Visitor IP: real address recorded; client-sent `X-Forwarded-For: 6.6.6.6` ignored | pass |

Test course 8 deleted afterwards.

Server load after install and tests: memory 548 of 964 MB used (415 MB available), swap 116 MB
of 2 GB, disk 5.3 of 30 GB (19 %). Outbound (`tx`, the 1 GB free allowance): 9.8 MB on the
install day, mostly the tests.

## 2026-12-25 — cutover (approved by the owner)

Worker variable `DEFAULT_ORIGIN` changed from `render` to `gcp` (Worker version
`dcff1e70-9bfb-4184-8923-c46ebbe60c01`). Without the test cookie the catalogue now answers from
Google Cloud (200, 6 courses, ~0.35 s; Render answered 404 for it). Render is untouched and
remains the rollback: set `DEFAULT_ORIGIN=render` (Workers → projects → Settings → Variables).

Still to do: watch `vnstat -m` and the billing report for a few days; then remove Render and the
Oracle/Render remnants from the repository and update README.md (asks the owner first).

## 2026-12-25 — Render removed; Library of Curiosity added as courses

- Worker `projects` now only serves Google Cloud (version `e20b4bdb-e121-4b5f-9090-f04300a2a20f`):
  the Render fallback, the `__origin` test switch and the bindings `MOODLE_ORIGIN`, `DEFAULT_ORIGIN`
  and secret `ORIGIN_KEY` are gone. Checked after deploy: catalogue 200 (6 courses), home 200,
  `/` → portfolio.
- Removed from the repository: `render.yaml`, `moodle/docker/` (the Render image),
  `moodle/deploy/install-server.sh` and its guide (Oracle-era), and `moodle/DEPLOY.md`, replaced by
  `moodle/README.md`.
- The Render service itself is deleted by the owner in the Render dashboard.
- `projects.json` gained the 7 Library of Curiosity items (text and links exactly as on the
  portfolio); `seed_projects.php` puts projects in the categories *Gallery of Play* and *Library of
  Curiosity*, creates missing courses and leaves existing courses' content alone (`--update` to
  rewrite). Tested locally: 13 courses, two categories, a second run changes nothing.

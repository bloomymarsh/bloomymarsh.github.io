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
| `install.sh` on Debian 13 | **not yet run** (Debian mirrors are not reachable from the development environment) |
| Anything through the real tunnel / Workers VPC | **not yet run** |

Local-only difference: the local test needed `$CFG->reverseproxy = true` because the stand-in listens
on a different port from PHP. The real server does not use it.

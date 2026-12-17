# Portfolio Visitor Analytics (`local_bmanalytics`)

This plugin shows which portfolio projects visitors open, how far they read, and when they come back. It works with `theme_bloomymarsh`'s name entrance. It does not touch Moodle core.

## Install

1. Copy this folder to `<moodle>/public/local/bmanalytics`, or to `<moodle>/local/bmanalytics` on Moodle versions without `public/`.
2. Run `php admin/cli/upgrade.php --non-interactive`. This creates the three tables, the capabilities and the purge task.
3. Optional: change the retention in *Site administration › Plugins › Local plugins › Portfolio Visitor Analytics*. The default is 180 days.
4. Open the dashboard at *Site administration › Reports › Portfolio Visitor Analytics* (`/local/bmanalytics/index.php`).

The theme detects the plugin on its own. When the plugin is installed:

- `enter.php` calls `\local_bmanalytics\tracker::entered()`.
- The entrance note changes to say what is kept.

When the plugin is not installed, the theme works as before and the entrance note still says nothing is stored.

## Who is a visitor

A visitor is a browser that typed a name at the portfolio entrance.

- **Cookie.** On entry the browser gets `BMVISITOR`, a first-party cookie with 128 random bits. It is HttpOnly and SameSite=Lax, and Secure on HTTPS. It lives on the Moodle cookie path and lasts for the retention period.
- **What is stored.** Only the cookie's sha256 is stored. Admins see its first 8 characters as the *Visitor ID*.
- **Name.** The name is cleaned with `PARAM_TEXT`, which strips tags, and cut to 40 characters. It is escaped on output. It is not verified.
- **Repeat visits.** They are new visits of the same visitor. A visit ends after 30 minutes without activity.
- **New visitor.** Clearing cookies or switching device or browser shows up as a new visitor.
- **Not tracked.** Browsers that never enter a name, and anybody signed in with a real account (admins included), are not tracked.
- **Not a login.** The visitor ID never authenticates anybody. Visitors browse as Moodle's shared guest user, as before. No Moodle accounts are created.

## What is recorded, and how

| Event | Where it comes from | Kind |
|---|---|---|
| `portfolio_entry` | server, when the name is submitted | measured |
| `catalogue_view`, `course_view`, `activity_view` (Moodle pages) | server, footer hook on the page that was served | measured |
| `course_view` revisit flag | server: same project opened in an earlier visit | measured |
| `section_view` | browser: half the section (or half the screen, for long sections) in view for 1.5 s; once per page view | measured |
| `scroll_depth` 25/50/75/90/100 | browser, throttled to 250 ms, once each per page view | measured |
| `engagement` (seconds) | browser: tab visible **and** input in the last 60 s; background tabs never count | measured |
| `activity_view` for link-out resources (`mod_url`) | browser: the click on our domain; what happens on the other site is unknown | measured click only |
| `course_exit` | browser, on `pagehide`: last section that was on screen | measured, best effort |
| `portfolio_exit` | not stored: the last event of each visit | **inferred** |
| visit length | first to last event of a visit | **inferred** |

The browser sends events in batches, every 15 s and when the page is hidden or left, using `sendBeacon` to `collect.php`. The server trusts none of it as identity:

- The request must carry the visitor's sesskey and visitor cookie.
- The page view ID must be one the server issued to *that* visitor in the last 6 hours.
- The project and activity come from the server's record of that page view, not from the request.
- Sections and activities must belong to that project.
- Duplicate sections, milestones and exits are dropped.
- Active time can never exceed the time since the page was served.
- A batch holds at most 40 events.

**Limits of what can be tracked:**

- **What a visitor does on an external site** cannot be seen. Only the click is recorded.
- **`course_exit`** is lost if the browser is killed without a `pagehide` event. This can happen on some mobile browsers.
- **Active time** cannot tell reading from idling while the visitor still touches the page. The 60 s input window is the compromise.
- **"Progress"** is sections read ÷ visible sections. An empty section 0, which the theme hides, is not counted. Opening a project never counts as reading it.

## Privacy

**What is kept:**

- The name the visitor typed.
- The hash of a random cookie.
- Visit start and end times.
- The page, section and activity events above.

The data is pseudonymous, not anonymous: a name plus a journey can identify a person.

**What is not kept:**

- No IP address.
- No user agent.
- No fingerprinting.
- No third-party requests.

**Removal:**

- **Retention.** The scheduled task `\local_bmanalytics\task\purge` (daily, 03:xx) deletes visitors, visits and events older than the retention period.
- **One visitor.** An admin with `local/bmanalytics:delete` can delete one visitor's records from the visitor page.
- **Moodle data requests.** The records are not linked to a Moodle account, so the privacy API provider declares them as metadata only. A Moodle data request cannot find them. Use the delete button instead.

## Access

The dashboard has three pages: `index.php`, `visitor.php` and `project.php`.

- Each page calls `admin_externalpage_setup()` and `require_capability('local/bmanalytics:view')`. This capability carries `RISK_PERSONAL` and is given to managers only.
- Guests and other users get "Access denied".
- Deleting a visitor's records needs a POST with sesskey and confirmation, plus `local/bmanalytics:delete`.
- `collect.php` only accepts events as described above. It returns nothing.

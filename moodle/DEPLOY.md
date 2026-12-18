# Project library (Moodle) — deployment

> **Chosen setup (migration in progress):** a free Google Cloud e2-micro with no public IPv4,
> reached through Cloudflare Tunnel and Workers VPC from the Worker at
> `https://projects.bloomymarsh.workers.dev/projects/`. Steps, costs and the Workers VPC beta
> fallback: `moodle/deploy/gcp/README.md`; results: `moodle/deploy/gcp/MIGRATION-LOG.md`.
> The Render service (`moodle/docker/`) stays as the rollback until the migration is verified;
> after that, Render, Docker and the Oracle-era `moodle/deploy/install-server.sh` are removed.

The portfolio (this repository, GitHub Pages) stays the landing page. Each
Gallery project is a Moodle course in a project library at `/projects`.
This folder holds everything Moodle-side. **None of it is deployed by GitHub
Pages** (`_config.yml` excludes it), and nothing here has been deployed to a
production server yet.

```
moodle/
  theme/bloomymarsh/        Boost child theme: museum wall, name entrance, course page
  cli/seed_projects.php     creates/updates one course per project from projects.json
  projects.json             the six Gallery projects (text, media, links), from index.html
  tools/trace_frames.py     traces the hand-drawn frames/controls from the design mockups
  worker/projects-router.js Cloudflare Worker that serves /projects from the Moodle server
```

## 1. Why `bloomymarsh.github.io/projects` cannot be Moodle

GitHub Pages serves static files only. It cannot run PHP and cannot proxy a
path to another server. The `*.github.io` DNS belongs to GitHub, so no
reverse proxy can be put in front of `bloomymarsh.github.io`.

`/projects` on the same host as the portfolio therefore needs **a custom
domain** with a proxy in front of both servers. The supported options:

| Option | URL of the library | What changes |
|---|---|---|
| **A (recommended)** Custom domain + Cloudflare Worker | `https://www.example.com/projects/` | Domain on Cloudflare. The Worker sends `/projects/*` to Moodle and everything else to GitHub Pages. |
| B Subdomain | `https://projects.example.com/` | Simplest: no proxy. Set `MOODLE.base` in `js/moodle-config.js` to the full URL. Not under `/projects`. |
| C One server for both | `https://www.example.com/projects/` | nginx serves the static portfolio and Moodle. GitHub Pages is no longer used. |

Until one of these is live, the portfolio's `Moodle →`, `Go to my Moodle`, the
computer and every `Read more` point at `/projects/...`, which **404s on
bloomymarsh.github.io**.

## 2. Option A, step by step

### DNS and the portfolio
1. Buy or choose a domain (here `www.example.com`). Add it to Cloudflare; set
   the registrar's nameservers to Cloudflare's.
2. GitHub Pages custom domain: repository Settings → Pages → Custom domain
   `www.example.com`. This commits a `CNAME` file. `bloomymarsh.github.io` then
   redirects to the custom domain.
3. Cloudflare DNS: `www` CNAME → `bloomymarsh.github.io`. Keep it **DNS only (grey
   cloud)** until GitHub shows the certificate as issued and "Enforce HTTPS" is
   on. Then switch it to **Proxied (orange)**. SSL/TLS mode: **Full (strict)**.
4. The Moodle server gets its own hostname, e.g. `moodle-origin.example.net`
   (A record to the server, with its own TLS certificate, e.g. Let's Encrypt).

### The Worker
5. Create a Worker from `moodle/worker/projects-router.js`.
   - Variable: `MOODLE_ORIGIN = https://moodle-origin.example.net`
   - Route: `www.example.com/*`

### The Moodle server
Requirements of Moodle 5.3, from its installer: PHP ≥ 8.3, PostgreSQL ≥ 17 or
MariaDB ≥ 11.4, `max_input_vars` ≥ 5000.

6. Install Moodle 5.3 with its `public/` directory served at the path
   `/projects/`. nginx sketch, PHP-FPM:

   ```nginx
   location = /projects { return 301 /projects/; }
   location /projects/ {
       alias /var/www/moodle/public/;
       index index.php;
       try_files $uri $uri/ /projects/r.php;
   }
   location ~ ^/projects/(.+\.php)(/.*)?$ {
       alias /var/www/moodle/public/$1;
       fastcgi_split_path_info ^(.+\.php)(/.*)$;
       include fastcgi_params;
       fastcgi_param SCRIPT_FILENAME /var/www/moodle/public/$1;
       fastcgi_param PATH_INFO $2;
       fastcgi_pass unix:/run/php/php8.3-fpm.sock;
   }
   location ~ /\. { deny all; }
   ```
   The dataroot must be outside the web root.

7. `config.php` (on the server only; it holds the DB password, **never commit it**):

   ```php
   $CFG->wwwroot   = 'https://www.example.com/projects';
   $CFG->dataroot  = '/var/moodledata';
   $CFG->reverseproxy = true;   // the browser's host (www.example.com) differs from the origin's
   $CFG->sslproxy  = false;     // true only if the Worker talks to the origin over plain HTTP
   $CFG->sessioncookiepath = '/projects/';  // Moodle derives this from wwwroot; stated for clarity
   $CFG->routerconfigured = true;  // the try_files line above routes to r.php
   ```
   - **Cookies and sessions:** the browser only ever talks to `www.example.com`.
     Moodle's session cookie is host-only and scoped to `/projects/`. The
     portfolio sets no cookies. The Worker passes `Set-Cookie` through
     unchanged.
   - **HTTPS:** TLS ends at Cloudflare, which then calls the origin over HTTPS
     (`sslproxy = false`).
8. Install and select the theme:
   ```bash
   cp -r moodle/theme/bloomymarsh /var/www/moodle/public/theme/
   sudo -u www-data php /var/www/moodle/admin/cli/upgrade.php --non-interactive
   sudo -u www-data php /var/www/moodle/admin/cli/cfg.php --name=theme --set=bloomymarsh
   ```
   Optional: if the portfolio is not at `/` of the same domain, set where the logo goes:
   ```bash
   sudo -u www-data php /var/www/moodle/admin/cli/cfg.php --component=theme_bloomymarsh --name=portfoliourl --set=https://www.example.com/
   ```

## 3. Visitor (guest) access

Visitors never register. They come in as **Moodle's built-in guest account**.
The name they type is not a credential and creates no account. It is kept
only in their PHP session to say "Hello, Name". It is never stored in the
database, a URL or the logs. The shared guest user's profile is never touched.

Site settings (Site administration, or CLI `admin/cli/cfg.php --name=X --set=Y`):

| Setting | Value | Why |
|---|---|---|
| `forcelogin` | 0 | The catalogue is public. |
| `guestloginbutton` | 1 | Guest login is allowed. `theme/bloomymarsh/enter.php` refuses without it. |
| `autologinguests` | 1 | A direct course link (Read more) logs a visitor in as guest. |
| `enablemyhome` | 1 | In 5.3, when empty, anonymous visitors are sent to the login page. |
| `defaulthomepage` | 0 (Site) | `/projects/` is the catalogue. |
| `frontpage`, `frontpageloggedin` | 6 (list of all courses) | The theme draws this list as the museum wall. |

Per course: the **Guest access** enrolment method is enabled, with no password.
The seeder does this.

## 4. Courses

```bash
sudo -u www-data php /path/to/repo/moodle/cli/seed_projects.php --moodle=/var/www/moodle --portfolio=/path/to/repo
```
It is idempotent: it matches courses by short name = project slug. It prints the
slug → course id map. Paste that map into `js/moodle-config.js`. A project left
`null` there opens the catalogue and logs a console warning; it never links to a
course that does not exist.

The course text, videos and links come from `projects.json`, which was
generated from `index.html`. The project media are read from the portfolio
checkout.

## 5. Checks after deploying
- `https://www.example.com/` → portfolio. `https://www.example.com/projects/` →
  catalogue with the name entrance.
- Empty name → message, stays on the entrance. A name → "Hello, Name", 6 framed
  courses.
- A Read more link in a private window → straight to the course as guest
  (Journey B).
- Moodle notifications: Site administration → Notifications shows no errors.

## Portfolio Visitor Analytics (optional plugin)

`moodle/local/bmanalytics` adds an admin-only dashboard showing which projects visitors open, how far they read and when they return. To install it, copy the folder to `public/local/bmanalytics` on the server and run `php admin/cli/upgrade.php --non-interactive`.

See `moodle/local/bmanalytics/README.md` for what is recorded, what is measured and what is inferred, the privacy and retention rules, and who can access the data. The theme works with or without it.

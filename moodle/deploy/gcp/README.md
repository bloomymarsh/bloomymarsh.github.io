# Project library on Google Cloud (free tier) behind Cloudflare

```
bloomymarsh.github.io (GitHub Pages)
   │ links, and the live course list (fetch of /local/bmcatalogue/courses.php)
   ▼
https://projects.bloomymarsh.workers.dev/projects/   Cloudflare Worker "projects" (free plan)
   │ Workers VPC Service binding (MOODLE)        ← no caching anywhere on this path
   ▼
Cloudflare Tunnel (cloudflared on the server, connecting out over IPv6)
   ▼
Google Cloud e2-micro, us-central1, Debian 13: private IPv4 + public IPv6, NO public IPv4
   Nginx (127.0.0.1:80 only) → PHP-FPM → MariaDB → Moodle 5.3.2 (+ theme and local plugins)
```

Why this shape: a public IPv4 on a Google Cloud VM costs $0.005/hour (about $3.65/month), even on
the free e2-micro. External IPv6 is free. A tunnel alone needs a domain you own; Workers VPC lets the
existing free `workers.dev` address reach the tunnel instead.

## Cost (checked 2026-12-18)

| Item | Cost | Source |
|---|---|---|
| e2-micro in us-west1/us-central1/us-east1 | $0 (one per month) | Google Cloud Free Tier |
| 30 GB standard persistent disk | $0 ("30 GB-months standard persistent disk") | Free Tier |
| External IPv6 on the VM | $0 ("not charged … for external IPv6 addresses that are assigned to VM instances") | VPC network pricing |
| Public IPv4, Cloud NAT, snapshots | not created | |
| Outbound data | first **1 GB/month** free (North America, excluding China and Australia), then billed | Free Tier |
| Cloudflare Worker | $0, free plan: 100,000 requests/day | Workers pricing |
| Cloudflare Tunnel | $0 | |
| Workers VPC | $0 **while in open beta** ("Workers VPC is free during the open beta period") | Workers VPC pricing |

**$0 holds only while** outbound data stays under 1 GB a month, the Worker stays under its free
limits, and Workers VPC stays free. A budget alert warns you; it does not stop charges.

### Workers VPC is a beta

Cloudflare says: "Workers VPC is currently in beta. Features and APIs may change before general
availability. While in beta, Workers VPC is available for free to all Workers plans."

If it gets a price, or stops working for this setup, the fallback in order of preference:

1. **Public IPv4 on the VM (about $3.65/month).** Reserve nothing: edit the VM's network interface,
   set *External IPv4 address* to *Ephemeral*, put Caddy or certbot on it with a `<ip>.sslip.io`
   name, and point the Worker's `MOODLE_ORIGIN` at it (the Worker already supports that mode).
   Ask before doing this: it is a paid resource.
2. **A domain of your own (about $10/year).** Add it to Cloudflare; a tunnel *published application*
   then gives `learn.<your-domain>` directly, with no Workers VPC.
3. **Rollback to Render** (free, but it forgets every change when it sleeps): set the Worker variable
   `DEFAULT_ORIGIN=render`. Only while the Render service still exists.

## Steps that need you (no passwords or tokens go into a chat)

### A. Google Cloud console — https://console.cloud.google.com

1. **Project**: top bar → project picker → *New project* → name `bloomymarsh-moodle` → *Create*.
2. **Billing**: ☰ → *Billing* → link the project to your billing account (the card is needed even
   for free-tier use).
3. **Budget and alerts**: *Billing* → *Budgets & alerts* → *Create budget*.
   - Scope: this project only. Amount: **$1**.
   - Thresholds: 50 %, 90 %, 100 % of *actual* spend, and 100 % of *forecasted* spend.
   - Keep "Email alerts to billing admins and users" on.
   This only emails you; it never stops anything.
4. **Compute Engine**: ☰ → *Compute Engine* → *Enable* the API (takes a minute).
5. **Network with IPv6**: ☰ → *VPC network* → *Create VPC network*.
   - Name `moodle-net`, subnet creation mode **Custom**.
   - New subnet: name `moodle-us-central1`, region **us-central1**, IPv4 range `10.10.0.0/24`,
     **IP stack type: IPv4 and IPv6 (dual-stack)**, **IPv6 access type: External**.
   - Firewall rules on this page: tick none. *Create*.
6. **One firewall rule, for browser SSH only**: *VPC network* → *Firewall* → *Create firewall rule*.
   - Name `allow-iap-ssh`, network `moodle-net`, direction Ingress, action Allow,
     targets *All instances in the network*, source IPv4 ranges `35.235.240.0/20`,
     protocols *Specified* → TCP `22`. *Create*. (35.235.240.0/20 is Google's IAP range; nothing else
     can connect in. Nginx is not reachable from the internet at all.)
7. **The VM**: *Compute Engine* → *VM instances* → *Create instance*.
   - Name `moodle`, region **us-central1**, zone `us-central1-a`.
   - Machine: series **E2**, type **e2-micro**.
   - Boot disk → *Change*: **Debian GNU/Linux 13 (trixie)**, disk type **Standard persistent disk**,
     size **30 GB**. (Not "Balanced": only Standard is in the free tier.)
   - Networking → network interface: network `moodle-net`, subnet `moodle-us-central1`,
     **IP stack type: IPv4 and IPv6 (dual-stack)**, **External IPv4 address: None**,
     external IPv6 address: ephemeral (automatic).
   - Leave *Allow HTTP/HTTPS traffic* unticked. Turn off the Ops Agent / observability add-ons if
     offered (they use memory and can bill for logs).
   - The price estimate on the right does not subtract the free tier; ignore it if everything above
     matches. *Create*.

### B. Cloudflare dashboard — https://dash.cloudflare.com

8. *Networking* → *Tunnels* → *Create a tunnel* → type **Cloudflared** → name `moodle-gcp` → *Save*.
   The next page shows an install command with a long token after `--token`. **Do not run that
   command**; just copy the token (it is a secret: paste it only into the SSH window in step 10).
   Skip the "route" page: Claude adds the Workers VPC Service.

### C. On the VM

9. *Compute Engine* → *VM instances* → **SSH** next to `moodle` (it connects through IAP).
10. In that window:
    ```bash
    curl -fsSL -6 https://raw.githubusercontent.com/bloomymarsh/bloomymarsh.github.io/claude/gifted-shannon-4o9a50/moodle/deploy/gcp/install.sh -o install.sh
    sudo bash install.sh
    ```
    It takes about 15 minutes. It asks you to choose the Moodle admin password, then for the
    tunnel token. Both are hidden as you type and stay on the server.
11. Tell Claude the last lines it printed (the self-test). Claude then creates the Workers VPC
    Service, binds it to the Worker with `DEFAULT_ORIGIN=render` (visitors still go to Render), and
    tests everything through `https://projects.bloomymarsh.workers.dev/__origin/gcp`.

## Test switch, cutover and rollback

- `https://projects.bloomymarsh.workers.dev/__origin/gcp` → this browser uses Google Cloud (1 day).
- `…/__origin/render` → this browser uses Render. `…/__origin/default` → back to the default.
- Cutover (after the checklist passes and you approve): Worker variable `DEFAULT_ORIGIN=gcp`.
- Rollback: `DEFAULT_ORIGIN=render`.

## Verification checklist (results go in MIGRATION-LOG.md)

- [ ] Tunnel connected (install self-test, and Cloudflare dashboard shows the tunnel *Healthy*).
- [ ] Worker → VPC Service → tunnel → Nginx returns Moodle pages over `__origin/gcp`.
- [ ] Admin sign-in works; session cookie is `Secure`, `HttpOnly`, path `/projects/`.
- [ ] Catalogue JSON lists the visible courses; a new/hidden/renamed course shows up within one
      reload; GitHub Pages renders it.
- [ ] SCORM 1.2 demo: two browsers get two separate demo learners, separate attempts and scores.
- [ ] Moodle records the real visitor IP (from the Worker), not a spoofed `X-Forwarded-For`.
- [ ] No `CF-Cache-Status: HIT` and no shared caching on pages, sign-in, SCORM launch or tracking.
- [ ] `vnstat -m` and Google Cloud billing show outbound data well under 1 GB.
- [ ] Backups: `sudo systemctl start moodle-backup` makes files in `/var/backups/moodle`.

## Day-to-day

- Outbound data this month: `vnstat -m` on the VM (counts everything the server sends, including
  pages through the tunnel). Billing → Reports shows what Google counts.
- Logs: `journalctl -u cloudflared-moodle`, `/var/log/nginx/error.log`, Moodle *Reports → Logs*.
- Update the theme and plugins: run `install.sh` again (it re-downloads them and upgrades Moodle's
  database; it does not reinstall or touch your courses).
- Backups are on the same disk. Download them now and then (browser SSH has *Download file*).
- After adding files under `moodle/theme` or `moodle/local`, run `moodle/deploy/gcp/make-files.sh`
  and commit `files.txt`, or the server will not fetch them.

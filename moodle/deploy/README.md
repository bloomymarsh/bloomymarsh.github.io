# Deploy the project library on your own server + Cloudflare Worker

> **The free setup is Render, not this:** see `moodle/docker/README.md`. This guide is for a server of your own (for example a small paid VPS), where Moodle keeps its data.

```
visitor ──https──> projects.bloomymarsh.workers.dev/projects/...   (Cloudflare Worker "projects")
                        │  adds the secret X-Origin-Key header
                        └──https──> <server-ip>.sslip.io/projects/... (Caddy → PHP → Moodle 5.3.2, PostgreSQL 17)
```

- **Portfolio:** stays at `https://bloomymarsh.github.io/`. Its Moodle links point to `https://projects.bloomymarsh.workers.dev/projects/`.
- **Worker:** already deployed. Until steps 2 and 3 are done, it answers "The project library is not online yet."
- **`<server-ip>.sslip.io`:** a free public DNS name that points to the IP address written in it. Workers cannot fetch a bare IP address, so the server needs a name.

## 1. A free server (Oracle Cloud Always Free)

1. **Account.** Create an account at <https://www.oracle.com/cloud/free/>. Oracle asks for a card to verify identity; Always Free resources are not charged.
2. **Instance.** Compute → Instances → Create instance:
   - **Image:** Canonical **Ubuntu 24.04**.
   - **Shape:** Ampere **VM.Standard.A1.Flex**, 1 OCPU, 6 GB memory. This is Always Free. The AMD micro shape with 1 GB also runs Moodle, but slowly.
   - **SSH key:** add yours, or download the one Oracle offers.
3. **Firewall.** On the instance's subnet, open Security List → Add ingress rules: TCP **80** and **443** from `0.0.0.0/0`.
4. **Connect.** `ssh ubuntu@<public-ip>`.

## 2. Install

On the server:

```bash
curl -fsSLO https://raw.githubusercontent.com/bloomymarsh/bloomymarsh.github.io/claude/gifted-shannon-4o9a50/moodle/deploy/install-server.sh
```
```bash
sudo PUBLIC_URL=https://projects.bloomymarsh.workers.dev bash install-server.sh
```

It takes about 10 minutes. It installs:
- PHP 8.3, PostgreSQL 17 and Caddy (which gets the HTTPS certificate on its own);
- Moodle 5.3.2, the theme, the analytics plugin and the six projects;
- a cron job that runs every minute, and firewall rules for ports 80 and 443.

At the end it prints `MOODLE_ORIGIN` and `ORIGIN_KEY`. The admin password goes to `/root/moodle-admin.txt`; read it with `sudo cat /root/moodle-admin.txt`.

**Re-running the script** updates the theme, plugin and courses from the repository and keeps the data. Once the branch is merged, set `REPO_REF=main`.

## 3. Connect the Worker

Cloudflare dashboard → Workers & Pages → **projects** → Settings → Variables and Secrets:

- `MOODLE_ORIGIN` = the printed `https://<ip>.sslip.io`, type **Text**.
- `ORIGIN_KEY` = the printed key, type **Secret**.

Deploy. Then open <https://projects.bloomymarsh.workers.dev/projects/>: you should see the name entrance. Log in at `/projects/login/index.php` and change the admin password.

## Checks after going live

- **Name entrance:** a name leads to "Hello, Name" and 6 framed projects. A Read more link from the portfolio opens the right project.
- **Server locked to the Worker:** `https://<ip>.sslip.io/projects/` opened directly answers 403.
- **Notifications:** Site administration → Notifications shows no errors, and cron ran in the last minute.

## Limits of this free setup

- **One server, no backups.** Back up with `sudo -u postgres pg_dump moodle > moodle.sql`, plus a copy of `/var/moodledata`.
- **Idle reclaim.** Oracle may reclaim an Always Free instance that stays idle for a long time.
- **Certificate fallback.** sslip.io certificates come from Let's Encrypt or ZeroSSL. If both refuse, Caddy keeps retrying, and the Worker shows a 525/526 error until one succeeds.
- **Address change.** Moving to a custom domain later means a new Worker route, a new `wwwroot` (`admin/cli/cfg.php` cannot change it: edit `/opt/moodle/config.php`), and a new `MOODLE.base` in `js/moodle-config.js`.

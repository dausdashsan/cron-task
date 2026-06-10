# Cron

Trigger URLs on a schedule using GitHub Actions. Jobs are defined in [`jobs.json`](jobs.json).

## Quick start

### 1. Create a public GitHub repo

```bash
git init
git add .
git commit -m "Initial cron setup"
```

Create a **public** repo on GitHub, then:

```bash
git remote add origin https://github.com/YOUR_USER/cron.git
git push -u origin main
```

Public repos get **unlimited** GitHub Actions minutes on standard Linux runners.

### 2. Add your endpoints

Edit [`jobs.json`](jobs.json) — one object per endpoint:

```json
[
  {
    "name": "hourly-sync",
    "schedule": "0 * * * *",
    "url": "https://api.example.com/cron/sync",
    "method": "GET"
  }
]
```

| Field | Required | Description |
|-------|----------|-------------|
| `name` | yes | Unique label (shown in logs) |
| `schedule` | yes | Cron expression in **UTC** |
| `url` | yes | Endpoint to call |
| `method` | no | HTTP method (default: `GET`) |
| `headers` | no | Request headers; use `${SECRET_NAME}` for tokens |
| `body` | no | Request body (objects are JSON-encoded) |
| `timeoutMs` | no | Timeout in ms (default: 30000) |

### 3. Add secrets (if needed)

If a job uses `${API_TOKEN}` in headers or body:

1. GitHub repo → **Settings → Secrets and variables → Actions → New repository secret**
2. Add the matching env var in [`.github/workflows/cron.yml`](.github/workflows/cron.yml):

```yaml
env:
  API_TOKEN: ${{ secrets.API_TOKEN }}
```

### 4. Enable and test

1. Go to **Actions** tab in your repo (workflows are enabled by default)
2. Open **Cron** workflow → **Run workflow**
3. Check **Run all jobs** to test every endpoint immediately
4. View logs for each job's status code and duration

Scheduled runs happen every **5 minutes** (GitHub minimum). The script only fires endpoints whose cron schedule falls in that window.

## Local testing

```bash
npm install

# Validate config and show which jobs are due
npm run validate

# Run all jobs regardless of schedule
node scripts/run-due-jobs.js --all

# Dry-run (no HTTP calls)
node scripts/run-due-jobs.js --all --dry-run
```

## How scheduling works

- Workflow runs every 5 minutes via `cron: "*/5 * * * *"`
- Each run checks `jobs.json` and triggers jobs due in the last ~6 minutes (5 min + grace for GitHub delays)
- Jobs with schedules like `0 * * * *` fire once per hour when the poller runs in that window

## Notes

- Cron schedules are **UTC**
- In public repos, scheduled workflows disable after **60 days** with no repo activity — push a commit to re-enable
- Design target endpoints to be **idempotent** (safe if called twice occasionally)

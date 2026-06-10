import { CronExpressionParser } from "cron-parser";
import { loadJobs } from "./config.js";
import { triggerJob } from "./trigger.js";

const POLL_INTERVAL_MINUTES = Number(process.env.POLL_INTERVAL_MINUTES ?? 5);
const GRACE_MS = 60_000;
const WINDOW_MS = POLL_INTERVAL_MINUTES * 60_000 + GRACE_MS;

function isDue(schedule, now = new Date()) {
  const interval = CronExpressionParser.parse(schedule, { currentDate: now });
  const prev = interval.prev().toDate();
  const elapsed = now.getTime() - prev.getTime();
  return elapsed >= 0 && elapsed < WINDOW_MS;
}

function parseArgs(argv) {
  const dryRun = argv.includes("--dry-run");
  const runAll = argv.includes("--all") || process.env.RUN_ALL === "true";
  return { dryRun, runAll };
}

async function main() {
  const { dryRun, runAll } = parseArgs(process.argv.slice(2));
  const jobs = loadJobs();
  const now = new Date();

  const due = runAll ? jobs : jobs.filter((job) => isDue(job.schedule, now));

  if (due.length === 0) {
    console.log(`No jobs due at ${now.toISOString()}`);
    return;
  }

  console.log(
    `${dryRun ? "[dry-run] " : ""}${due.length} job(s) due: ${due.map((j) => j.name).join(", ")}`
  );

  let failures = 0;

  for (const job of due) {
    if (dryRun) {
      console.log(`  ${job.name}: would ${job.method} ${job.url}`);
      continue;
    }

    try {
      const result = await triggerJob(job);
      const level = result.ok ? "ok" : "fail";
      console.log(
        `  ${job.name}: ${level} status=${result.status} duration=${result.durationMs}ms`
      );
      if (!result.ok) failures++;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      console.log(`  ${job.name}: error ${message}`);
      failures++;
    }
  }

  if (failures > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});

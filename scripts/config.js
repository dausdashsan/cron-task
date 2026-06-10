import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { CronExpressionParser } from "cron-parser";

const __dirname = dirname(fileURLToPath(import.meta.url));
const JOBS_PATH = resolve(__dirname, "..", "jobs.json");

const HTTP_METHODS = new Set([
  "GET",
  "POST",
  "PUT",
  "PATCH",
  "DELETE",
  "HEAD",
]);

export function substituteEnv(value) {
  if (typeof value !== "string") return value;
  return value.replace(/\$\{(\w+)\}/g, (_, key) => process.env[key] ?? "");
}

export function substituteEnvDeep(obj) {
  if (typeof obj === "string") return substituteEnv(obj);
  if (Array.isArray(obj)) return obj.map(substituteEnvDeep);
  if (obj && typeof obj === "object") {
    return Object.fromEntries(
      Object.entries(obj).map(([k, v]) => [k, substituteEnvDeep(v)])
    );
  }
  return obj;
}

function validateJob(job, index) {
  const label = `jobs[${index}]`;

  if (!job || typeof job !== "object") {
    throw new Error(`${label}: must be an object`);
  }
  if (!job.name || typeof job.name !== "string") {
    throw new Error(`${label}: "name" is required`);
  }
  if (!job.schedule || typeof job.schedule !== "string") {
    throw new Error(`${label}: "schedule" is required`);
  }
  if (!job.url || typeof job.url !== "string") {
    throw new Error(`${label}: "url" is required`);
  }

  try {
    CronExpressionParser.parse(job.schedule);
  } catch {
    throw new Error(`${label} "${job.name}": invalid cron "${job.schedule}"`);
  }

  try {
    new URL(job.url);
  } catch {
    throw new Error(`${label} "${job.name}": invalid url "${job.url}"`);
  }

  const method = (job.method ?? "GET").toUpperCase();
  if (!HTTP_METHODS.has(method)) {
    throw new Error(`${label} "${job.name}": unsupported method "${method}"`);
  }

  if (job.timeoutMs !== undefined && typeof job.timeoutMs !== "number") {
    throw new Error(`${label} "${job.name}": "timeoutMs" must be a number`);
  }

  return {
    name: job.name,
    schedule: job.schedule,
    url: job.url,
    method,
    headers: job.headers ?? undefined,
    body: job.body ?? undefined,
    timeoutMs: job.timeoutMs ?? 30_000,
  };
}

export function loadJobs() {
  const raw = readFileSync(JOBS_PATH, "utf8");
  const parsed = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    throw new Error("jobs.json must be a JSON array");
  }

  const jobs = parsed.map(validateJob);
  const names = new Set();

  for (const job of jobs) {
    if (names.has(job.name)) {
      throw new Error(`duplicate job name: "${job.name}"`);
    }
    names.add(job.name);
  }

  return jobs;
}

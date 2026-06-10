import { substituteEnvDeep } from "./config.js";

export async function triggerJob(job) {
  const headers = substituteEnvDeep(job.headers ?? {});
  const body = job.body !== undefined ? substituteEnvDeep(job.body) : undefined;

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), job.timeoutMs);

  const started = Date.now();

  try {
    const init = {
      method: job.method,
      headers,
      signal: controller.signal,
    };

    if (body !== undefined && job.method !== "GET" && job.method !== "HEAD") {
      init.body = typeof body === "string" ? body : JSON.stringify(body);
      if (!init.headers["Content-Type"] && typeof body !== "string") {
        init.headers["Content-Type"] = "application/json";
      }
    }

    const response = await fetch(job.url, init);
    const durationMs = Date.now() - started;

    return {
      ok: response.ok,
      status: response.status,
      durationMs,
    };
  } finally {
    clearTimeout(timeout);
  }
}

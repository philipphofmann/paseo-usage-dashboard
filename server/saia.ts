import type { z } from "zod";
import type { saiaSection } from "../shared/contract";
import { AUTH_PATH, describeError, readProviderKey, timeoutSignal } from "./auth";

export type SaiaSection = z.infer<typeof saiaSection>;
type SaiaWindow = SaiaSection["windows"][number];

// Window names come from the header fields x-ratelimit-{limit,remaining,reset}-requests-{10s,hour,day}.
const WINDOWS = [
  { id: "10s", durationSeconds: 10 },
  { id: "hour", durationSeconds: 3600 },
  { id: "day", durationSeconds: 86400 },
] as const;

export type SaiaReading = { observedAt: string; windows: SaiaWindow[] };

export type SaiaFetchResult =
  | { kind: "ok"; reading: SaiaReading }
  | { kind: "missing" }
  | { kind: "http"; status: number }
  | { kind: "error"; error: string };

let lastReading: SaiaReading | null = null;
let lastError: string | null = null;
let inflight: Promise<SaiaFetchResult> | null = null;

function header(headers: Headers, name: string): number | null {
  const raw = headers.get(name);
  if (raw === null) return null;
  const n = Number.parseFloat(raw);
  return Number.isFinite(n) ? n : null;
}

export function parseSaiaHeaders(headers: Headers, observedAtMs: number): SaiaWindow[] | null {
  const windows: SaiaWindow[] = [];
  for (const w of WINDOWS) {
    const limit = header(headers, `x-ratelimit-limit-requests-${w.id}`);
    const remaining = header(headers, `x-ratelimit-remaining-requests-${w.id}`);
    const reset = header(headers, `x-ratelimit-reset-requests-${w.id}`);
    if (limit === null || remaining === null || reset === null) return null;
    windows.push({
      id: w.id,
      durationSeconds: w.durationSeconds,
      limit,
      remaining,
      resetsAt: new Date(observedAtMs + reset * 1000).toISOString(),
    });
  }
  return windows;
}

async function sendCompletion(path: string): Promise<SaiaFetchResult> {
  const key = await readProviderKey("saia", path);
  if (!key) return { kind: "missing" };
  try {
    const res = await fetch("https://chat-ai.academiccloud.de/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        model: "meta-llama-3.1-8b-instruct",
        messages: [{ role: "user", content: "hi" }],
        max_tokens: 1,
      }),
      signal: timeoutSignal(10_000),
    });
    const observedAtMs = Date.now();
    await res.body?.cancel().catch(() => {});
    const windows = parseSaiaHeaders(res.headers, observedAtMs);
    if (windows) {
      return { kind: "ok", reading: { observedAt: new Date(observedAtMs).toISOString(), windows } };
    }
    if (res.status === 401 || res.status === 403) return { kind: "http", status: res.status };
    return {
      kind: "error",
      error: res.ok ? "rate limit headers missing" : `HTTP ${res.status}, no rate limit headers`,
    };
  } catch (error) {
    return { kind: "error", error: describeError(error) };
  }
}

/** Sends one real chat completion (costs one request of quota) and stores the reading. */
export function refreshSaia(path: string = AUTH_PATH): Promise<SaiaFetchResult> {
  if (inflight) return inflight;
  const run = sendCompletion(path)
    .then((result) => {
      if (result.kind === "ok") {
        lastReading = result.reading;
        lastError = null;
      } else if (result.kind === "http") {
        lastError = `HTTP ${result.status}, key rejected`;
      } else if (result.kind === "error") {
        lastError = result.error;
      }
      return result;
    })
    .finally(() => {
      inflight = null;
    });
  inflight = run;
  return run;
}

/** The section from memory. Costs nothing. */
export async function saiaSectionFromMemory(path: string = AUTH_PATH): Promise<SaiaSection> {
  if (lastReading) {
    return lastError
      ? { state: "error", error: lastError, observedAt: lastReading.observedAt, windows: lastReading.windows }
      : { state: "ok", observedAt: lastReading.observedAt, windows: lastReading.windows };
  }
  if (lastError) return { state: "error", error: lastError, windows: [] };
  const key = await readProviderKey("saia", path);
  return key ? { state: "not_fetched", windows: [] } : { state: "missing", windows: [] };
}

export async function readSaiaSection(refresh: boolean, path: string = AUTH_PATH): Promise<SaiaSection> {
  if (refresh) {
    const result = await refreshSaia(path);
    if (result.kind === "missing" && !lastReading) return { state: "missing", windows: [] };
  }
  return saiaSectionFromMemory(path);
}

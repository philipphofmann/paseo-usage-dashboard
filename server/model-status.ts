import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import type { z } from "zod";
import type { modelStatusSection } from "../shared/contract";
import { describeError, timeoutSignal } from "./auth";

export type ModelStatusSection = z.infer<typeof modelStatusSection>;

/**
 * Optional local config, outside the plugin folder:
 * {"modelStatus": {"label": "My provider", "url": "https://provider.example/v1/status"}}
 */
export const CONFIG_PATH = join(homedir(), ".config", "paseo-usage-dashboard", "config.json");

async function readFeed(): Promise<{ label: string; url: string } | null> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(CONFIG_PATH, "utf8"));
  } catch {
    return null;
  }
  const feed = (parsed as { modelStatus?: { label?: unknown; url?: unknown } } | null)?.modelStatus;
  if (!feed || typeof feed.url !== "string" || !/^https?:\/\//.test(feed.url)) return null;
  return { label: typeof feed.label === "string" && feed.label ? feed.label : "Model status", url: feed.url };
}

const str = (v: unknown, fallback = ""): string => (typeof v === "string" ? v : fallback);
const numOrNull = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const numOr0 = (v: unknown): number => numOrNull(v) ?? 0;

export async function fetchModelStatus(): Promise<ModelStatusSection> {
  const feed = await readFeed();
  if (!feed) return { state: "missing", models: [] };
  const label = feed.label;
  try {
    const res = await fetch(feed.url, {
      headers: { Accept: "application/json" },
      signal: timeoutSignal(10_000),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return { state: "error", label, error: `HTTP ${res.status}`, models: [] };
    }
    const body = (await res.json()) as { models?: unknown };
    const rawModels = Array.isArray(body.models) ? body.models : [];
    const models = rawModels.map((raw) => {
      const m = (raw ?? {}) as Record<string, unknown>;
      const rawDays = Array.isArray(m.days) ? m.days : [];
      const days = rawDays
        .map((d) => {
          const day = (d ?? {}) as Record<string, unknown>;
          return {
            day: str(day.day),
            checks: numOr0(day.checks),
            answered: numOr0(day.answered),
            msAverage: numOrNull(day.ms_average),
          };
        })
        .filter((d) => d.day !== "")
        .sort((a, b) => a.day.localeCompare(b.day))
        .slice(-30);
      return {
        id: str(m.id),
        name: str(m.name, str(m.id)),
        state: str(m.state, "unknown"),
        lastMs: numOrNull(m.last_ms),
        lastCheckedAt: typeof m.last_checked_at === "string" ? m.last_checked_at : null,
        days,
      };
    });
    return { state: "ok", label, fetchedAt: new Date().toISOString(), models };
  } catch (error) {
    return { state: "error", label, error: describeError(error), models: [] };
  }
}

import type { z } from "zod";
import type { ollamaSection } from "../shared/contract";
import { describeError, timeoutSignal } from "./auth";

export type OllamaSection = z.infer<typeof ollamaSection>;

const BASE = "http://localhost:11434";
const OFFLINE_CODES = new Set(["ECONNREFUSED", "ENOTFOUND", "EHOSTUNREACH", "ECONNRESET"]);

async function getJson(path: string): Promise<Record<string, unknown>> {
  const res = await fetch(BASE + path, { signal: timeoutSignal(2_000) });
  if (!res.ok) {
    await res.body?.cancel().catch(() => {});
    throw new Error(`HTTP ${res.status} on ${path}`);
  }
  return (await res.json()) as Record<string, unknown>;
}

function modelList(body: Record<string, unknown>): Record<string, unknown>[] {
  return Array.isArray(body.models) ? (body.models as Record<string, unknown>[]) : [];
}

export async function fetchOllama(): Promise<OllamaSection> {
  try {
    const [version, tags, ps] = await Promise.all([getJson("/api/version"), getJson("/api/tags"), getJson("/api/ps")]);
    return {
      state: "ok",
      version: typeof version.version === "string" ? version.version : undefined,
      models: modelList(tags)
        .filter((m) => typeof m.name === "string")
        .map((m) => ({
          name: m.name as string,
          sizeBytes: typeof m.size === "number" && Number.isFinite(m.size) ? m.size : null,
        })),
      running: modelList(ps)
        .map((m) => m.name)
        .filter((n): n is string => typeof n === "string"),
    };
  } catch (error) {
    const code = (error as { cause?: { code?: unknown } } | null)?.cause?.code;
    if (typeof code === "string" && OFFLINE_CODES.has(code)) return { state: "offline", models: [], running: [] };
    return { state: "error", error: describeError(error), models: [], running: [] };
  }
}

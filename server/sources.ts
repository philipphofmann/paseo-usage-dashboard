import type { PluginServerContext } from "@getpaseo/plugin/server";
import {
  hashAccountKey,
  unavailable,
  windowFromUsedPct,
  type UsageAccount,
  type UsageBalance,
  type UsageDetail,
  type UsageReport,
  type UsageScope,
  type UsageSourceRegistration,
} from "@getpaseo/plugin/server/usage";
import { z } from "zod";
import { AUTH_PATH, readProviderKey } from "./auth";
import { fetchDeepseek } from "./deepseek";
import { refreshSaia, type SaiaReading } from "./saia";

const storeInput = z.strictObject({ path: z.string().min(1) });

async function discoverAccount(
  scope: UsageScope,
  provider: "deepseek" | "saia",
  modelPrefix: string,
  label: string,
): Promise<UsageAccount[]> {
  if (scope.kind === "session") {
    if (scope.provider !== "opencode" || !scope.model?.startsWith(modelPrefix)) return [];
  }
  if (!(await readProviderKey(provider))) return [];
  return [
    {
      key: hashAccountKey(`${AUTH_PATH}:${provider}`),
      label,
      harness: "OpenCode",
      input: { path: AUTH_PATH },
    },
  ];
}

const deepseekSource: UsageSourceRegistration = {
  id: "usage-dashboard.deepseek",
  label: "DeepSeek",
  providers: ["opencode"],
  refresh: "automatic",
  input: storeInput,
  discover: (scope) => discoverAccount(scope, "deepseek", "deepseek/", "DeepSeek"),
  async fetch(raw): Promise<UsageReport> {
    const { path } = storeInput.parse(raw);
    const result = await fetchDeepseek(path);
    switch (result.kind) {
      case "http":
        return unavailable({ kind: "rejected", status: result.status });
      case "missing":
        return { status: "error", error: "No DeepSeek key in the OpenCode auth file" };
      case "error":
        return { status: "error", error: result.error };
      case "ok": {
        const balances: UsageBalance[] = [];
        const details: UsageDetail[] = [];
        for (const b of result.balances) {
          if (b.currency === "USD") {
            balances.push({ id: "usd", label: "Balance", shortLabel: "", remaining: b.total, unit: "usd" });
          } else {
            details.push({
              id: `balance_${b.currency.toLowerCase()}`,
              label: `Balance ${b.currency}`,
              value: b.total.toFixed(2),
            });
          }
        }
        return { status: "available", windows: [], balances, ...(details.length > 0 ? { details } : {}) };
      }
    }
  },
};

function saiaWindows(reading: SaiaReading) {
  const meta = {
    "10s": { id: "requests_10s", label: "Requests · 10 s", shortLabel: "10s", summary: false },
    hour: { id: "requests_hour", label: "Requests · hour", shortLabel: "h", summary: true },
    day: { id: "requests_day", label: "Requests · day", shortLabel: "d", summary: true },
  } as const;
  return reading.windows.map((w) => {
    const m = meta[w.id];
    return windowFromUsedPct({
      id: m.id,
      label: m.label,
      shortLabel: m.shortLabel,
      summary: m.summary,
      utilizationPct: w.limit > 0 ? Math.min(100, Math.max(0, ((w.limit - w.remaining) / w.limit) * 100)) : null,
      durationSeconds: w.durationSeconds,
      resetsAt: w.resetsAt,
    });
  });
}

const saiaSource: UsageSourceRegistration = {
  id: "usage-dashboard.saia",
  label: "SAIA (GWDG)",
  providers: ["opencode"],
  refresh: "manual",
  input: storeInput,
  discover: (scope) => discoverAccount(scope, "saia", "saia/", "SAIA (GWDG)"),
  async fetch(raw): Promise<UsageReport> {
    const { path } = storeInput.parse(raw);
    const result = await refreshSaia(path);
    switch (result.kind) {
      case "ok":
        return { status: "available", observedAt: result.reading.observedAt, windows: saiaWindows(result.reading) };
      case "http":
        return unavailable({ kind: "rejected", status: result.status });
      case "missing":
        return { status: "error", error: "No SAIA key in the OpenCode auth file" };
      case "error":
        return { status: "error", error: result.error };
    }
  },
};

export function registerUsageSources(server: PluginServerContext): void {
  server.registerUsageSource(deepseekSource);
  server.registerUsageSource(saiaSource);
}

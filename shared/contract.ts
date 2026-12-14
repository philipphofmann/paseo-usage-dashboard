import { defineRpc } from "@getpaseo/plugin";
import { z } from "zod";

/**
 * Shared contract between the daemon side and the dashboard screen.
 * Every section has a `state`. A section with `state: "error"` carries `error`.
 * No field ever holds a credential.
 */

const sectionState = z.enum(["ok", "error", "missing", "not_fetched", "offline"]);
export type SectionState = z.infer<typeof sectionState>;

/** DeepSeek prepaid balance from GET https://api.deepseek.com/user/balance. */
export const deepseekSection = z.object({
  state: sectionState, // ok | error | missing (no key in the OpenCode auth.json)
  error: z.string().optional(),
  fetchedAt: z.string().optional(), // ISO
  isAvailable: z.boolean().optional(), // vendor flag: balance is enough for API calls
  balances: z.array(
    z.object({
      currency: z.string(), // "USD" or "CNY"
      total: z.number(),
      granted: z.number(),
      toppedUp: z.number(),
    }),
  ),
});

/** SAIA request limits from the x-ratelimit-* headers of one chat completion. */
export const saiaSection = z.object({
  state: sectionState, // ok | error | missing | not_fetched (no reading since the daemon started)
  error: z.string().optional(),
  observedAt: z.string().optional(), // ISO time of the reading that `windows` comes from
  windows: z.array(
    z.object({
      id: z.enum(["10s", "hour", "day"]),
      durationSeconds: z.number(),
      limit: z.number(),
      remaining: z.number(),
      resetsAt: z.string(), // ISO, observedAt plus the reset seconds from the header
    }),
  ),
});

/**
 * Model health from an optional status feed. The feed URL and label come from the local config
 * file, see server/model-status.ts. The feed answers
 * {"models":[{"id","name","state","last_ms","last_checked_at","days":[{"day","checks","answered","ms_average"}]}]}.
 */
export const modelStatusSection = z.object({
  state: sectionState, // ok | error | missing (no feed configured)
  label: z.string().optional(), // card title from the config file
  error: z.string().optional(),
  fetchedAt: z.string().optional(),
  models: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      state: z.string(), // vendor value, "up" when healthy
      lastMs: z.number().nullable(),
      lastCheckedAt: z.string().nullable(),
      /** One entry per day, oldest first, at most 30. */
      days: z.array(
        z.object({
          day: z.string(), // YYYY-MM-DD
          checks: z.number(),
          answered: z.number(),
          msAverage: z.number().nullable(),
        }),
      ),
    }),
  ),
});

/** Local Ollama server at http://localhost:11434. */
export const ollamaSection = z.object({
  state: sectionState, // ok | offline | error
  error: z.string().optional(),
  version: z.string().optional(),
  models: z.array(z.object({ name: z.string(), sizeBytes: z.number().nullable() })),
  running: z.array(z.string()), // names of the models loaded in memory
});

const spendModel = z.object({
  id: z.string(), // "provider/model", for example "deepseek/deepseek-chat"
  messages: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  cacheReadTokens: z.number(),
  cost: z.number(), // USD as OpenCode computed it
});
const spendRange = z.object({
  days: z.number(),
  sessions: z.number(),
  messages: z.number(),
  totalCost: z.number(),
  inputTokens: z.number(),
  outputTokens: z.number(),
  cacheReadTokens: z.number(),
  models: z.array(spendModel), // sorted by cost, then by input tokens, descending
});
export type SpendRange = z.infer<typeof spendRange>;

/** OpenCode spend from `opencode stats --days N --models`. */
export const opencodeSpendSection = z.object({
  state: sectionState, // ok | error | missing (opencode binary not found)
  error: z.string().optional(),
  fetchedAt: z.string().optional(),
  ranges: z.array(spendRange), // one entry for 7 days and one for 30 days
});

const usageReport = z.object({
  id: z.string(), // opaque Paseo report id
  sourceId: z.string(), // "claude", "antigravity"
  sourceLabel: z.string(),
  accountLabel: z.string().optional(),
  fetchedAt: z.string().optional(),
  manual: z.boolean(), // the source fetches only on an explicit refresh
  status: z.enum(["available", "unavailable", "error", "not_fetched"]),
  error: z.string().optional(), // text for unavailable and error
  refreshError: z.string().optional(), // the last forced refresh of this report failed
  planLabel: z.string().optional(),
  windows: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      usedPct: z.number().nullable(),
      resetsAt: z.string().nullable(),
      durationSeconds: z.number().nullable(),
    }),
  ),
  balances: z.array(
    z.object({
      id: z.string(),
      label: z.string(),
      used: z.number().nullable(),
      remaining: z.number().nullable(),
      limit: z.number().nullable(),
      unit: z.string(),
    }),
  ),
  details: z.array(z.object({ id: z.string(), label: z.string(), value: z.string() })),
});
export type UsageReportCard = z.infer<typeof usageReport>;

/**
 * Paseo's built-in account usage reports, read with `paseo usage ls --json`.
 * The plugin's own sources are left out, because the DeepSeek and SAIA cards show them.
 */
export const subscriptionsSection = z.object({
  state: sectionState, // ok | error | missing (paseo CLI not found)
  error: z.string().optional(),
  reports: z.array(usageReport),
});

export type SubscriptionsSection = z.infer<typeof subscriptionsSection>;

export const dashboardSnapshot = z.object({
  fetchedAt: z.string(),
  deepseek: deepseekSection,
  saia: saiaSection,
  modelStatus: modelStatusSection,
  ollama: ollamaSection,
  opencodeSpend: opencodeSpendSection,
});
export type DashboardSnapshot = z.infer<typeof dashboardSnapshot>;

/**
 * Reads every section. `force` skips the daemon cache for the free sections.
 * `refreshSaia` sends one real SAIA chat completion, which costs one request of the SAIA quota.
 * Without `refreshSaia` the SAIA section holds the last reading, or `not_fetched`.
 */
export const readDashboardRpc = defineRpc({
  name: "dashboard.read",
  input: z.object({ force: z.boolean(), refreshSaia: z.boolean() }),
  output: dashboardSnapshot,
});

/**
 * Reads Paseo's built-in usage reports. It is a separate RPC because it runs the paseo CLI,
 * which is slower than the other sections. `force` refreshes the manual sources only.
 */
export const readSubscriptionsRpc = defineRpc({
  name: "dashboard.subscriptions",
  input: z.object({ force: z.boolean() }),
  output: subscriptionsSection,
});

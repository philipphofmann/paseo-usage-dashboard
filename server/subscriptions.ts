import { existsSync } from "node:fs";
import { execCommand } from "@getpaseo/plugin/server";
import type { SubscriptionsSection, UsageReportCard } from "../shared/contract";
import { describeError } from "./auth";

export type { SubscriptionsSection };

/** The plugin's own usage sources. Their data has its own cards on the dashboard. */
const OWN_PREFIX = "usage-dashboard.";

const CLI_CANDIDATES = [
  "/Applications/Paseo.app/Contents/Resources/bin/paseo",
  "/opt/homebrew/bin/paseo",
  "/usr/local/bin/paseo",
];

function cliPath(): string {
  return CLI_CANDIDATES.find((candidate) => existsSync(candidate)) ?? "paseo";
}

type Json = Record<string, unknown>;
const isObject = (value: unknown): value is Json => typeof value === "object" && value !== null && !Array.isArray(value);
const str = (value: unknown): string | undefined => (typeof value === "string" && value !== "" ? value : undefined);
const num = (value: unknown): number | null => (typeof value === "number" && Number.isFinite(value) ? value : null);
const list = (value: unknown): Json[] => (Array.isArray(value) ? value.filter(isObject) : []);

function problemText(problem: unknown): string {
  if (!isObject(problem)) return "Paseo gave no reason.";
  if (problem.kind === "expired") return "The login expired. Sign in again with the provider CLI.";
  if (problem.kind === "rejected") return `The provider rejected the login (HTTP ${String(problem.status)}).`;
  return str(problem.detail) ?? "No quota is available for this login.";
}

function usedPct(window: Json): number | null {
  const used = num(window.usedPct);
  if (used != null) return used;
  const remaining = num(window.remainingPct);
  return remaining == null ? null : 100 - remaining;
}

export function toCard(entry: Json): UsageReportCard | null {
  const id = str(entry.id);
  const sourceId = str(entry.sourceId);
  if (!id || !sourceId || sourceId.startsWith(OWN_PREFIX)) return null;
  const report = isObject(entry.report) ? entry.report : {};
  const rawStatus = str(report.status);
  const status =
    rawStatus === "available" || rawStatus === "unavailable" || rawStatus === "not_fetched" ? rawStatus : "error";
  const error =
    status === "unavailable"
      ? problemText(report.problem)
      : status === "error"
        ? (str(report.error) ?? "The usage read failed without a message.")
        : undefined;
  return {
    id,
    sourceId,
    sourceLabel: str(entry.sourceLabel) ?? sourceId,
    accountLabel: isObject(entry.account) ? str(entry.account.label) : undefined,
    fetchedAt: str(entry.successfulAt) ?? str(entry.fetchedAt),
    manual: entry.refresh === "manual",
    status,
    error,
    planLabel: str(report.planLabel),
    windows: list(report.windows).map((window) => ({
      id: str(window.id) ?? "window",
      label: str(window.label) ?? "Usage",
      usedPct: usedPct(window),
      resetsAt: str(window.resetsAt) ?? null,
      durationSeconds: num(window.durationSeconds),
    })),
    balances: list(report.balances).map((balance) => ({
      id: str(balance.id) ?? "balance",
      label: str(balance.label) ?? "Balance",
      used: num(balance.used),
      remaining: num(balance.remaining),
      limit: num(balance.limit),
      unit: str(balance.unit) ?? "",
    })),
    details: list(report.details).map((detail) => ({
      id: str(detail.id) ?? "detail",
      label: str(detail.label) ?? "",
      value: str(detail.value) ?? "",
    })),
  };
}

async function runJson(args: string[]): Promise<unknown> {
  const { stdout } = await execCommand(cliPath(), [...args, "--json"], { timeout: 20_000 });
  return JSON.parse(stdout);
}

/**
 * Reads the built-in reports. With `force`, each manual report is refreshed with
 * `paseo usage inspect <id> --refresh`. Automatic reports are left to Paseo's own schedule,
 * because the Claude usage endpoint throttles forced reads. A global `usage ls --refresh` is
 * not used, because it would also refresh the plugin's SAIA source and spend one SAIA request.
 */
export async function fetchSubscriptions(force: boolean): Promise<SubscriptionsSection> {
  let entries: Json[];
  try {
    entries = list(await runJson(["usage", "ls"]));
  } catch (error) {
    const missing = isObject(error) && error.code === "ENOENT";
    return {
      state: missing ? "missing" : "error",
      error: missing ? "The paseo CLI was not found on this host." : describeError(error),
      reports: [],
    };
  }
  const cards = entries.map(toCard).filter((card): card is UsageReportCard => card !== null);
  if (!force) return { state: "ok", reports: cards };
  const refreshed = await Promise.all(
    cards.map(async (card) => {
      if (!card.manual) return card;
      try {
        const entry = await runJson(["usage", "inspect", card.id, "--refresh"]);
        return (isObject(entry) ? toCard(entry) : null) ?? card;
      } catch (error) {
        return { ...card, refreshError: describeError(error) };
      }
    }),
  );
  return { state: "ok", reports: refreshed };
}

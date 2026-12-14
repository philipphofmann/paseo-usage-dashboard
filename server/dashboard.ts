import type { DashboardSnapshot } from "../shared/contract";
import { describeError } from "./auth";
import { TtlCache } from "./cache";
import { type DeepseekSection, deepseekToSection, fetchDeepseek } from "./deepseek";
import { fetchModelStatus, type ModelStatusSection } from "./model-status";
import { fetchOllama, type OllamaSection } from "./ollama";
import { readSaiaSection } from "./saia";
import { fetchOpencodeSpend, type SpendSection } from "./spend";
import { describeError as describe } from "./auth";
import { fetchSubscriptions, type SubscriptionsSection } from "./subscriptions";

const MIN = 60_000;
const notError = (d: { state: string }) => d.state !== "error";

const deepseekCache = new TtlCache<DeepseekSection>(5 * MIN, notError);
const modelStatusCache = new TtlCache<ModelStatusSection>(5 * MIN, notError);
const ollamaCache = new TtlCache<OllamaSection>(5 * MIN, notError);
const spendCache = new TtlCache<SpendSection>(10 * MIN, notError);
const subscriptionsCache = new TtlCache<SubscriptionsSection>(2 * MIN, notError);

/** Runs one section loader. A throw becomes an error section built by `fail`. */
async function guard<T>(load: () => Promise<T>, fail: (error: string) => T): Promise<T> {
  try {
    return await load();
  } catch (error) {
    return fail(describeError(error));
  }
}

export async function readDashboard(input: { force: boolean; refreshSaia: boolean }): Promise<DashboardSnapshot> {
  const { force, refreshSaia } = input;
  const [deepseek, saia, modelStatus, ollama, opencodeSpend] = await Promise.all([
    guard(
      () => deepseekCache.get(async () => deepseekToSection(await fetchDeepseek()), force),
      (error) => ({ state: "error" as const, error, balances: [] }),
    ),
    guard(
      () => readSaiaSection(refreshSaia),
      (error) => ({ state: "error" as const, error, windows: [] }),
    ),
    guard(
      () => modelStatusCache.get(fetchModelStatus, force),
      (error) => ({ state: "error" as const, error, models: [] }),
    ),
    guard(
      () => ollamaCache.get(fetchOllama, force),
      (error) => ({ state: "error" as const, error, models: [], running: [] }),
    ),
    guard(
      () => spendCache.get(fetchOpencodeSpend, force),
      (error) => ({ state: "error" as const, error, ranges: [] }),
    ),
  ]);
  return { fetchedAt: new Date().toISOString(), deepseek, saia, modelStatus, ollama, opencodeSpend };
}

export async function readSubscriptions(input: { force: boolean }): Promise<SubscriptionsSection> {
  try {
    return await subscriptionsCache.get(() => fetchSubscriptions(input.force), input.force);
  } catch (error) {
    return { state: "error", error: describe(error), reports: [] };
  }
}

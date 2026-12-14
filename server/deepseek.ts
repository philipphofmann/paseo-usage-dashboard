import type { z } from "zod";
import type { deepseekSection } from "../shared/contract";
import { AUTH_PATH, describeError, readProviderKey, timeoutSignal } from "./auth";

export type DeepseekSection = z.infer<typeof deepseekSection>;
type Balance = DeepseekSection["balances"][number];

export type DeepseekResult =
  | { kind: "ok"; isAvailable: boolean; balances: Balance[]; fetchedAt: string }
  | { kind: "missing" }
  | { kind: "http"; status: number }
  | { kind: "error"; error: string };

function num(value: unknown): number {
  const n = typeof value === "string" ? Number(value) : typeof value === "number" ? value : NaN;
  return Number.isFinite(n) ? n : 0;
}

/** Reads the key on every call, then asks DeepSeek for the balance. */
export async function fetchDeepseek(path: string = AUTH_PATH): Promise<DeepseekResult> {
  const key = await readProviderKey("deepseek", path);
  if (!key) return { kind: "missing" };
  try {
    const res = await fetch("https://api.deepseek.com/user/balance", {
      headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
      signal: timeoutSignal(10_000),
    });
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      return res.status === 401 || res.status === 403
        ? { kind: "http", status: res.status }
        : { kind: "error", error: `HTTP ${res.status}` };
    }
    const body = (await res.json()) as { is_available?: unknown; balance_infos?: unknown };
    const infos = Array.isArray(body.balance_infos) ? body.balance_infos : [];
    const balances: Balance[] = infos.map((raw) => {
      const info = (raw ?? {}) as Record<string, unknown>;
      return {
        currency: typeof info.currency === "string" ? info.currency : "?",
        total: num(info.total_balance),
        granted: num(info.granted_balance),
        toppedUp: num(info.topped_up_balance),
      };
    });
    return {
      kind: "ok",
      isAvailable: body.is_available === true,
      balances,
      fetchedAt: new Date().toISOString(),
    };
  } catch (error) {
    return { kind: "error", error: describeError(error) };
  }
}

export function deepseekToSection(result: DeepseekResult): DeepseekSection {
  switch (result.kind) {
    case "ok":
      return {
        state: "ok",
        fetchedAt: result.fetchedAt,
        isAvailable: result.isAvailable,
        balances: result.balances,
      };
    case "missing":
      return { state: "missing", balances: [] };
    case "http":
      return { state: "error", error: `HTTP ${result.status}, key rejected`, balances: [] };
    case "error":
      return { state: "error", error: result.error, balances: [] };
  }
}

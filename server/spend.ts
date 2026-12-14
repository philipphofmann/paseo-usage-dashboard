import type { z } from "zod";
import { execCommand } from "@getpaseo/plugin/server";
import type { opencodeSpendSection } from "../shared/contract";
import { describeError } from "./auth";
import { parseOpencodeStats } from "./spend-parser";

export type SpendSection = z.infer<typeof opencodeSpendSection>;

async function runStats(days: number) {
  const { stdout } = await execCommand("opencode", ["stats", "--days", String(days), "--models"], {
    timeout: 30_000,
    maxBuffer: 8 * 1024 * 1024,
    env: { ...process.env, NO_COLOR: "1" },
  });
  return parseOpencodeStats(stdout, days);
}

export async function fetchOpencodeSpend(): Promise<SpendSection> {
  try {
    const ranges = await Promise.all([runStats(7), runStats(30)]);
    return { state: "ok", fetchedAt: new Date().toISOString(), ranges };
  } catch (error) {
    if ((error as { code?: unknown } | null)?.code === "ENOENT") return { state: "missing", ranges: [] };
    return { state: "error", error: describeError(error), ranges: [] };
  }
}

import { readFile } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";

export const AUTH_PATH = join(homedir(), ".local", "share", "opencode", "auth.json");

/**
 * Reads auth.json[provider].key. Returns null when the file, the entry or the key is missing.
 * The value goes only into request headers. Nothing logs it.
 */
export async function readProviderKey(provider: "deepseek" | "saia", path: string = AUTH_PATH): Promise<string | null> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await readFile(path, "utf8"));
  } catch {
    return null;
  }
  if (typeof parsed !== "object" || parsed === null) return null;
  const entry = (parsed as Record<string, unknown>)[provider];
  if (typeof entry !== "object" || entry === null) return null;
  const key = (entry as Record<string, unknown>).key;
  return typeof key === "string" && key.length > 0 ? key : null;
}

/** AbortSignal.timeout exists at runtime (Node 17.3+) but not in the installed type set. */
export function timeoutSignal(ms: number): AbortSignal {
  return (AbortSignal as unknown as { timeout(ms: number): AbortSignal }).timeout(ms);
}

export function describeError(error: unknown): string {
  if (error instanceof Error) {
    if (error.name === "TimeoutError" || error.name === "AbortError") return "request timed out";
    const cause = (error as { cause?: { code?: unknown } }).cause;
    if (cause && typeof cause.code === "string") return cause.code;
    return error.message.slice(0, 200);
  }
  return "unknown error";
}

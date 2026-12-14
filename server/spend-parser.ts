import type { SpendRange } from "../shared/contract";

type SpendModel = SpendRange["models"][number];

const ANSI_PATTERN = /\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07]*(?:\x07|\x1b\\)/g;
const SUFFIX: Record<string, number> = { K: 1e3, M: 1e6, B: 1e9, T: 1e12 };

export function stripAnsi(text: string): string {
  return text.replace(ANSI_PATTERN, "");
}

/** Parses "1,204", "$3.04", "176.1M", "311.1K" and "0". Returns null for anything else. */
export function parseCount(raw: string): number | null {
  const match = /^\$?\s*(\d[\d,]*(?:\.\d+)?|\.\d+)\s*([KMBT])?$/i.exec(raw.trim());
  if (!match) return null;
  const base = Number(match[1].replace(/,/g, ""));
  if (!Number.isFinite(base)) return null;
  const suffix = match[2] ? SUFFIX[match[2].toUpperCase()] : 1;
  return base * suffix;
}

type Section = "overview" | "cost" | "models" | null;

const TITLES: Record<string, Section> = {
  OVERVIEW: "overview",
  "COST & TOKENS": "cost",
  "MODEL USAGE": "models",
};

function emptyModel(id: string): SpendModel {
  return { id, messages: 0, inputTokens: 0, outputTokens: 0, cacheReadTokens: 0, cost: 0 };
}

/**
 * Parses the box tables of `opencode stats --days N --models`.
 * Throws when no table is recognized.
 */
export function parseOpencodeStats(output: string, days: number): SpendRange {
  const range: SpendRange = {
    days,
    sessions: 0,
    messages: 0,
    totalCost: 0,
    inputTokens: 0,
    outputTokens: 0,
    cacheReadTokens: 0,
    models: [],
  };
  let section: Section = null;
  let current: SpendModel | null = null;
  let recognized = false;

  for (const rawLine of stripAnsi(output).split(/\r?\n/)) {
    const boxed = /^[│|](.*)[│|]\s*$/.exec(rawLine.trim());
    if (!boxed) continue;
    const content = boxed[1];
    const trimmed = content.trim();
    if (trimmed === "") continue;
    if (trimmed in TITLES) {
      section = TITLES[trimmed];
      current = null;
      recognized = true;
      continue;
    }
    if (section === null) continue;

    const pair = /^(.*?)\s+(\S+)$/.exec(trimmed);
    if (section === "models") {
      const isMetric = content.startsWith("  ");
      if (!isMetric) {
        current = emptyModel(trimmed);
        range.models.push(current);
        continue;
      }
      if (!current || !pair) continue;
      const value = parseCount(pair[2]);
      if (value === null) continue;
      switch (pair[1].toLowerCase()) {
        case "messages":
          current.messages = value;
          break;
        case "input tokens":
          current.inputTokens = value;
          break;
        case "output tokens":
          current.outputTokens = value;
          break;
        case "cache read":
          current.cacheReadTokens = value;
          break;
        case "cost":
          current.cost = value;
          break;
      }
      continue;
    }

    if (!pair) continue;
    const value = parseCount(pair[2]);
    if (value === null) continue;
    const label = pair[1].toLowerCase();
    if (section === "overview") {
      if (label === "sessions") range.sessions = value;
      else if (label === "messages") range.messages = value;
    } else {
      if (label === "total cost") range.totalCost = value;
      else if (label === "input") range.inputTokens = value;
      else if (label === "output") range.outputTokens = value;
      else if (label === "cache read") range.cacheReadTokens = value;
    }
  }

  if (!recognized) throw new Error("unrecognized opencode stats output");
  range.models.sort((a, b) => b.cost - a.cost || b.inputTokens - a.inputTokens);
  return range;
}

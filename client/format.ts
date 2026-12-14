/** Pure formatting helpers. No React, no platform APIs. */

export function parseTime(iso: string | null | undefined): number | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  return Number.isNaN(t) ? null : t;
}

/** "3 h 12 min", "45 min", "2 d 4 h", "under 1 min". */
export function formatDuration(ms: number): string {
  const totalMin = Math.floor(ms / 60000);
  if (totalMin < 1) return "under 1 min";
  const d = Math.floor(totalMin / 1440);
  const h = Math.floor((totalMin % 1440) / 60);
  const m = totalMin % 60;
  if (d > 0) return h > 0 ? d + " d " + h + " h" : d + " d";
  if (h > 0) return m > 0 ? h + " h " + m + " min" : h + " h";
  return m + " min";
}

/** "resets in 3 h 12 min", or a note when the time has passed. */
export function formatReset(resetsAt: string | null | undefined, now: number): string | null {
  const t = parseTime(resetsAt);
  if (t == null) return null;
  const diff = t - now;
  if (diff <= 0) return "window has reset";
  if (diff < 60000) return "resets in " + Math.ceil(diff / 1000) + " s";
  return "resets in " + formatDuration(diff);
}

/** "just now", "5 min ago", "2 h 10 min ago". */
export function formatAgo(iso: string | null | undefined, now: number): string | null {
  const t = parseTime(iso);
  if (t == null) return null;
  const diff = now - t;
  if (diff < 45000) return "just now";
  return formatDuration(diff) + " ago";
}

function trim(n: number): string {
  const s = Math.abs(n) >= 100 ? n.toFixed(0) : Math.abs(n) >= 10 ? n.toFixed(1) : n.toFixed(2);
  return s.includes(".") ? s.replace(/0+$/, "").replace(/\.$/, "") : s;
}

export function formatCompact(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return trim(n / 1e9) + "B";
  if (a >= 1e6) return trim(n / 1e6) + "M";
  if (a >= 1e3) return trim(n / 1e3) + "k";
  return String(Math.round(n));
}

export function formatInt(n: number): string {
  return Math.round(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
}

export function formatMoney(n: number, currency = "USD"): string {
  const sym = currency === "USD" ? "$" : currency === "CNY" ? "\u{a5}" : currency + " ";
  const digits = n !== 0 && Math.abs(n) < 0.01 ? 4 : 2;
  return sym + n.toFixed(digits);
}

export function formatPct(n: number): string {
  return Math.round(n) + "%";
}

export function formatBytes(n: number | null): string {
  if (n == null) return "";
  const gb = n / 1e9;
  if (gb >= 1) return gb.toFixed(gb >= 10 ? 0 : 1) + " GB";
  return Math.round(n / 1e6) + " MB";
}

export function clamp(n: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, n));
}

/** Share of a window that has elapsed, 0 to 1, or null when it cannot be known. */
export function elapsedShare(
  resetsAt: string | null | undefined,
  durationSeconds: number | undefined,
  now: number,
): number | null {
  const end = parseTime(resetsAt);
  if (end == null || !durationSeconds || durationSeconds <= 0) return null;
  const start = end - durationSeconds * 1000;
  return clamp((now - start) / (durationSeconds * 1000), 0, 1);
}

export function splitModelId(id: string): { provider: string; model: string } {
  const i = id.indexOf("/");
  if (i < 0) return { provider: "other", model: id };
  return { provider: id.slice(0, i), model: id.slice(i + 1) };
}

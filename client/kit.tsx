import { createContext, useContext, useMemo, type ReactNode } from "react";
import { Text, type StyleProp, type TextStyle } from "react-native";
import type { PluginHostProps } from "@getpaseo/plugin/client";

type Theme = PluginHostProps["theme"];

export type Tone = "ok" | "warning" | "danger" | "neutral";

export const space = { 1: 4, 2: 8, 3: 12, 4: 16, 5: 20, 6: 24, 8: 32 } as const;
export const RADIUS = 12;

const FALLBACK_FONT = { sm: 12, base: 14, lg: 16, xl: 18, "2xl": 22, "3xl": 28, "4xl": 36 };

export interface Kit {
  bg: string;
  surface: string;
  raised: string;
  border: string;
  fg: string;
  muted: string;
  accent: string;
  accentFg: string;
  success: string;
  warning: string;
  danger: string;
  fs: typeof FALLBACK_FONT;
  compact: boolean;
  toneColor(tone: Tone): string;
  alpha(color: string, opacity: number): string;
}

/** Appends an alpha channel to a hex or rgb color. Other formats pass through unchanged. */
export function withAlpha(color: string, opacity: number): string {
  const a = Math.max(0, Math.min(1, opacity));
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (hex) {
    let h = hex[1];
    if (h.length === 3) h = h.split("").map((x) => x + x).join("");
    const aa = Math.round(a * 255).toString(16).padStart(2, "0");
    return "#" + h + aa;
  }
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i.exec(color.trim());
  if (rgb) return "rgba(" + rgb[1] + ", " + rgb[2] + ", " + rgb[3] + ", " + a + ")";
  return color;
}

export function makeKit(theme: Theme, compact: boolean): Kit {
  const c = theme.colors;
  const f = theme.fontSize;
  const success = c.statusSuccess || "#3fb950";
  const warning = c.statusWarning || "#d29922";
  const danger = c.statusDanger || "#f85149";
  const muted = c.foregroundMuted || "#8b949e";
  return {
    bg: c.surface0 || "#0d1117",
    surface: c.surface1 || "#161b22",
    raised: c.surface2 || "#21262d",
    border: c.border || "#30363d",
    fg: c.foreground || "#e6edf3",
    muted,
    accent: c.accent || "#58a6ff",
    accentFg: c.accentForeground || "#ffffff",
    success,
    warning,
    danger,
    fs: {
      sm: f?.sm ?? FALLBACK_FONT.sm,
      base: f?.base ?? FALLBACK_FONT.base,
      lg: f?.lg ?? FALLBACK_FONT.lg,
      xl: f?.xl ?? FALLBACK_FONT.xl,
      "2xl": f?.["2xl"] ?? FALLBACK_FONT["2xl"],
      "3xl": f?.["3xl"] ?? FALLBACK_FONT["3xl"],
      "4xl": f?.["4xl"] ?? FALLBACK_FONT["4xl"],
    },
    compact,
    toneColor(tone) {
      if (tone === "ok") return success;
      if (tone === "warning") return warning;
      if (tone === "danger") return danger;
      return muted;
    },
    alpha: withAlpha,
  };
}

const KitContext = createContext<Kit | null>(null);

export function KitProvider({
  theme,
  compact,
  children,
}: {
  theme: Theme;
  compact: boolean;
  children: ReactNode;
}) {
  const kit = useMemo(() => makeKit(theme, compact), [theme, compact]);
  return <KitContext.Provider value={kit}>{children}</KitContext.Provider>;
}

export function useKit(): Kit {
  const kit = useContext(KitContext);
  if (!kit) throw new Error("useKit needs a KitProvider");
  return kit;
}

/** Meter tone from a used percentage. Under 70 ok, 70 to 90 warning, above 90 danger. */
export function toneForUsed(pct: number | null | undefined): Tone {
  if (pct == null || Number.isNaN(pct)) return "neutral";
  if (pct > 90) return "danger";
  if (pct >= 70) return "warning";
  return "ok";
}

type FontKey = keyof Kit["fs"];

export interface TxtProps {
  children?: ReactNode;
  size?: FontKey;
  color?: string;
  weight?: "400" | "500" | "600" | "700";
  /** Tabular figures for numbers. */
  num?: boolean;
  numberOfLines?: number;
  style?: StyleProp<TextStyle>;
}

/** The only Text in the plugin. It always sets an explicit color. */
export function Txt({ children, size = "base", color, weight, num, numberOfLines, style }: TxtProps) {
  const k = useKit();
  const fontSize = k.fs[size];
  return (
    <Text
      numberOfLines={numberOfLines}
      style={[
        {
          color: color ?? k.fg,
          fontSize,
          lineHeight: Math.round(fontSize * 1.3),
          fontWeight: weight,
          fontVariant: num ? ["tabular-nums"] : undefined,
        },
        style,
      ]}
    >
      {children}
    </Text>
  );
}

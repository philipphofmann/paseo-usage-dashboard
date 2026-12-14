import { useEffect, useState, type ReactNode } from "react";
import { Pressable, View, type DimensionValue, type StyleProp, type ViewStyle, type LayoutChangeEvent } from "react-native";
import { Icon } from "@getpaseo/plugin/client/ui";
import { RADIUS, space, toneForUsed, useKit, Txt, type Tone } from "./kit";

/** Current time in ms, refreshed on an interval. Drives relative labels. */
export function useNow(intervalMs = 30000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), intervalMs);
    return () => clearInterval(id);
  }, [intervalMs]);
  return now;
}

export function Card({
  title,
  icon,
  trailing,
  children,
  tint,
  gap = space[3],
}: {
  title?: string;
  icon?: ReactNode;
  trailing?: ReactNode;
  children: ReactNode;
  /** Background override, used for the low balance tint. */
  tint?: string;
  gap?: number;
}) {
  const k = useKit();
  return (
    <View
      style={{
        flexGrow: 1,
        backgroundColor: tint ?? k.surface,
        borderWidth: 1,
        borderColor: k.border,
        borderRadius: RADIUS,
        padding: space[4],
        gap,
      }}
    >
      {title ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[2], minHeight: space[6] }}>
          {icon}
          <View style={{ flex: 1 }}>
            <Txt size="base" weight="600" numberOfLines={1}>
              {title}
            </Txt>
          </View>
          {trailing}
        </View>
      ) : null}
      {children}
    </View>
  );
}

export function SectionTitle({ children, hint }: { children: string; hint?: string }) {
  const k = useKit();
  return (
    <View style={{ gap: space[1], marginTop: space[2] }}>
      <Txt size="sm" weight="600" color={k.muted} style={{ textTransform: "uppercase", letterSpacing: 1 }}>
        {children}
      </Txt>
      {hint ? (
        <Txt size="sm" color={k.muted}>
          {hint}
        </Txt>
      ) : null}
    </View>
  );
}

export function Dot({ color, size = 8 }: { color: string; size?: number }) {
  return <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />;
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: Tone }) {
  const k = useKit();
  const color = tone === "neutral" ? k.muted : k.toneColor(tone);
  return (
    <View
      style={{
        paddingHorizontal: space[2],
        paddingVertical: 2,
        borderRadius: 999,
        backgroundColor: k.alpha(color, 0.14),
        borderWidth: 1,
        borderColor: k.alpha(color, 0.35),
      }}
    >
      <Txt size="sm" weight="600" color={color}>
        {label}
      </Txt>
    </View>
  );
}

export function Skeleton({ width = "100%", height = 12, radius = 6 }: { width?: DimensionValue; height?: number; radius?: number }) {
  const k = useKit();
  return <View style={{ width, height, borderRadius: radius, backgroundColor: k.raised }} />;
}

export function SkeletonBlock({ lines = 3 }: { lines?: number }) {
  const rows = [];
  for (let i = 0; i < lines; i += 1) {
    rows.push(
      <View key={i} style={{ gap: space[2] }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
          <Skeleton width="38%" height={10} />
          <Skeleton width="14%" height={10} />
        </View>
        <Skeleton height={10} radius={5} />
      </View>,
    );
  }
  return <View style={{ gap: space[4] }}>{rows}</View>;
}

/** One line of explanation for a section that has no data. */
export function Note({
  icon = "Info",
  tone = "neutral",
  children,
}: {
  icon?: string;
  tone?: Tone;
  children: string;
}) {
  const k = useKit();
  const color = k.toneColor(tone);
  return (
    <View style={{ flexDirection: "row", alignItems: "flex-start", gap: space[2] }}>
      <View style={{ paddingTop: 2 }}>
        <Icon name={icon} size={14} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Txt size="sm" color={tone === "neutral" ? k.muted : color}>
          {children}
        </Txt>
      </View>
    </View>
  );
}

export function Button({
  label,
  icon,
  onPress,
  loading,
  disabled,
  variant = "outline",
  accessibilityLabel,
}: {
  label: string;
  icon?: string;
  onPress(): void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "outline" | "ghost";
  accessibilityLabel?: string;
}) {
  const k = useKit();
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: "row",
        alignItems: "center",
        gap: space[2],
        paddingHorizontal: space[3],
        paddingVertical: space[2],
        minHeight: 32,
        borderRadius: 8,
        borderWidth: variant === "outline" ? 1 : 0,
        borderColor: k.border,
        backgroundColor: pressed ? k.raised : variant === "outline" ? k.surface : "transparent",
        opacity: off ? 0.55 : 1,
      })}
    >
      {icon ? <Icon name={icon} size={14} color={k.fg} /> : null}
      <Txt size="sm" weight="600">
        {label}
      </Txt>
    </Pressable>
  );
}

/** Responsive card grid. One column when compact, otherwise two or three by measured width. */
export function Grid({ children, minColumn = 320, maxColumns = 3 }: { children: ReactNode[] | ReactNode; minColumn?: number; maxColumns?: number }) {
  const k = useKit();
  const [width, setWidth] = useState(0);
  const gap = space[4];
  const items = (Array.isArray(children) ? children : [children]).filter(Boolean);
  let columns = 1;
  if (!k.compact && width > 0) {
    columns = Math.max(1, Math.min(maxColumns, Math.floor((width + gap) / (minColumn + gap))));
  }
  const itemWidth: DimensionValue = columns === 1 ? "100%" : Math.floor((width - gap * (columns - 1)) / columns);
  const rowStyle: StyleProp<ViewStyle> = { flexDirection: "row", flexWrap: "wrap", gap };
  return (
    <View style={rowStyle} onLayout={(e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width)}>
      {items.map((child, i) => (
        <View key={i} style={{ width: itemWidth, flexGrow: columns === 1 ? 1 : 0, alignSelf: "stretch" }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export { toneForUsed };

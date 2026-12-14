import { useEffect, useRef, useState } from "react";
import { Animated, Easing, View } from "react-native";
import { clamp } from "./format";
import { space, useKit, Txt, type Tone } from "./kit";

const TRACK_HEIGHT = 10;

const FILL_MS = 400;

/**
 * Animates the fill toward `target`. After the animation time it reports `settled`, and the bar
 * then draws a plain View with the exact width. The bar is therefore correct even on a client
 * where the animation frames do not run.
 */
function useFill(target: number): { value: Animated.Value; settled: boolean } {
  const value = useRef(new Animated.Value(0)).current;
  const [settledFor, setSettledFor] = useState<number | null>(null);
  useEffect(() => {
    const anim = Animated.timing(value, {
      toValue: target,
      duration: FILL_MS,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    });
    anim.start();
    const timer = setTimeout(() => setSettledFor(target), FILL_MS + 80);
    return () => {
      anim.stop();
      clearTimeout(timer);
    };
  }, [target, value]);
  return { value, settled: settledFor === target };
}

/** A thick rounded bar. Fill is 0 to 100. Pace is the 0 to 1 share of the window that has elapsed. */
export function Bar({
  fill,
  tone,
  color,
  pace,
  height = TRACK_HEIGHT,
}: {
  fill: number;
  tone?: Tone;
  /** Overrides the tone color. */
  color?: string;
  pace?: number | null;
  height?: number;
}) {
  const k = useKit();
  const target = clamp(fill, 0, 100);
  const { value: anim, settled } = useFill(target);
  const fillColor = color ?? k.toneColor(tone ?? "neutral");
  const width = anim.interpolate({ inputRange: [0, 100], outputRange: ["0%", "100%"] });
  return (
    <View style={{ height: height + 6, justifyContent: "center" }}>
      <View
        style={{
          height,
          borderRadius: height / 2,
          backgroundColor: k.raised,
          overflow: "hidden",
        }}
      >
        {settled ? (
          <View style={{ width: `${target}%`, height, borderRadius: height / 2, backgroundColor: fillColor }} />
        ) : (
          <Animated.View style={{ width, height, borderRadius: height / 2, backgroundColor: fillColor }} />
        )}
      </View>
      {pace != null ? (
        <View
          pointerEvents="none"
          style={{
            position: "absolute",
            left: `${clamp(pace, 0, 1) * 100}%`,
            top: 0,
            bottom: 0,
            width: 2,
            marginLeft: -1,
            borderRadius: 1,
            backgroundColor: k.fg,
            opacity: 0.85,
          }}
        />
      ) : null}
    </View>
  );
}

export interface MeterProps {
  label: string;
  /** Used share, 0 to 100. Null when the source gives none. */
  usedPct: number | null;
  tone: Tone;
  /** Large figure on the right. */
  valueText: string;
  /** Left caption under the bar, for example "resets in 3 h 12 min". */
  caption?: string | null;
  /** Right caption under the bar. */
  detail?: string | null;
  detailTone?: Tone;
  pace?: number | null;
}

export function Meter({ label, usedPct, tone, valueText, caption, detail, detailTone = "neutral", pace }: MeterProps) {
  const k = useKit();
  const accessible =
    label + ", " + valueText + (caption ? ", " + caption : "") + (detail ? ", " + detail : "");
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessible}
      accessibilityValue={usedPct == null ? undefined : { min: 0, max: 100, now: Math.round(usedPct) }}
      style={{ gap: space[2] }}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: space[2] }}>
        <View style={{ flex: 1 }}>
          <Txt size="base" weight="500" numberOfLines={1}>
            {label}
          </Txt>
        </View>
        <Txt size="xl" weight="600" num color={usedPct == null ? k.muted : k.fg}>
          {valueText}
        </Txt>
      </View>
      <Bar fill={usedPct ?? 0} tone={tone} pace={pace} />
      {caption || detail ? (
        <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[2] }}>
          <Txt size="sm" color={k.muted} num>
            {caption ?? ""}
          </Txt>
          {detail ? (
            <Txt size="sm" color={detailTone === "neutral" ? k.muted : k.toneColor(detailTone)} num>
              {detail}
            </Txt>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

/** Text for how the used share compares with an even pace. */
export function paceDetail(usedPct: number | null, pace: number | null): { text: string; tone: Tone } | null {
  if (usedPct == null || pace == null) return null;
  const diff = usedPct - pace * 100;
  if (diff > 10) return { text: "ahead of even pace", tone: "warning" };
  if (diff < -10) return { text: "under even pace", tone: "neutral" };
  return { text: "on even pace", tone: "neutral" };
}

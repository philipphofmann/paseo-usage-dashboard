import { useState } from "react";
import { Pressable, View } from "react-native";
import { ProviderIcon } from "@getpaseo/plugin/client/ui";
import type { Async, ProviderSnapshot } from "./data";
import { space, useKit, Txt } from "./kit";
import { Dot, Note, Skeleton } from "./primitives";

type Entry = ProviderSnapshot["entries"][number];
type Level = "available" | "unavailable" | "error" | "checking";

function levelOf(e: Entry): Level {
  if (e.status === "ready") return "available";
  if (e.status === "error") return "error";
  if (e.status === "loading") return "checking";
  return "unavailable";
}

const LEVEL_TEXT: Record<Level, string> = {
  available: "available",
  unavailable: "unavailable",
  error: "error",
  checking: "checking",
};

export function StatusStrip({ providers }: { providers: Async<ProviderSnapshot> }) {
  const k = useKit();
  const [selected, setSelected] = useState<string | null>(null);

  if (providers.loading && !providers.data) {
    return (
      <View style={{ flexDirection: "row", gap: space[2], flexWrap: "wrap" }}>
        {[88, 96, 104, 80, 92].map((w, i) => (
          <Skeleton key={i} width={w} height={28} radius={14} />
        ))}
      </View>
    );
  }
  if (!providers.data) {
    return <Note icon="TriangleAlert" tone="danger">{providers.error ?? "Provider status is not available."}</Note>;
  }
  const entries = providers.data.entries.filter((e) => e.enabled !== false);
  if (entries.length === 0) return <Note icon="Info">No enabled providers.</Note>;

  const colorOf = (l: Level) =>
    l === "available" ? k.success : l === "error" ? k.danger : l === "unavailable" ? k.warning : k.muted;
  const chosen = entries.find((e) => e.provider === selected);

  return (
    <View style={{ gap: space[2] }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[2] }}>
        {entries.map((e) => {
          const level = levelOf(e);
          const label = e.label ?? e.provider;
          const on = e.provider === selected;
          return (
            <Pressable
              key={e.provider}
              accessibilityRole="button"
              accessibilityLabel={label + ", " + LEVEL_TEXT[level] + (e.error ? ". Press for details." : "")}
              accessibilityState={{ selected: on }}
              onPress={() => setSelected(on ? null : e.provider)}
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: space[2],
                paddingHorizontal: space[3],
                paddingVertical: space[1] + 2,
                borderRadius: 999,
                borderWidth: 1,
                borderColor: on ? k.accent : k.border,
                backgroundColor: k.surface,
              }}
            >
              {k.compact ? null : <ProviderIcon provider={e.provider} size={14} color={k.fg} />}
              <Txt size="sm" weight="500">
                {label}
              </Txt>
              <Dot color={colorOf(level)} size={8} />
            </Pressable>
          );
        })}
      </View>
      {chosen ? (
        <Note icon={levelOf(chosen) === "error" ? "TriangleAlert" : "Info"} tone={levelOf(chosen) === "error" ? "danger" : "neutral"}>
          {(chosen.label ?? chosen.provider) +
            " is " +
            LEVEL_TEXT[levelOf(chosen)] +
            (chosen.error ? ". " + chosen.error : ".")}
        </Note>
      ) : null}
    </View>
  );
}

import { useMemo, useState } from "react";
import { Pressable, View } from "react-native";
import type { DashboardSnapshot, SpendRange } from "../shared/contract";
import type { Async } from "./data";
import { Gate } from "./gate";
import { formatAgo, formatCompact, formatMoney, splitModelId } from "./format";
import { space, useKit, Txt, type Kit } from "./kit";
import { Bar } from "./meter";
import { Card, Dot, Note, SectionTitle } from "./primitives";

type SpendModel = SpendRange["models"][number];

const RANGES = [7, 30] as const;
const SHOWN = 10;
/** Models without a recorded cost are secondary, so only the top few show. */
const SHOWN_FREE = 4;
const SHADES = [1, 0.7, 0.5, 0.36, 0.26];

function Segmented({ value, onChange }: { value: number; onChange(days: number): void }) {
  const k = useKit();
  return (
    <View
      accessibilityRole="tablist"
      style={{
        flexDirection: "row",
        padding: 2,
        borderRadius: 8,
        backgroundColor: k.raised,
        gap: 2,
      }}
    >
      {RANGES.map((d) => {
        const on = d === value;
        return (
          <Pressable
            key={d}
            accessibilityRole="tab"
            accessibilityLabel={"Show the last " + d + " days"}
            accessibilityState={{ selected: on }}
            onPress={() => onChange(d)}
            style={{
              paddingHorizontal: space[3],
              paddingVertical: space[1],
              borderRadius: 6,
              backgroundColor: on ? k.surface : "transparent",
              borderWidth: on ? 1 : 0,
              borderColor: k.border,
            }}
          >
            <Txt size="sm" weight="600" num color={on ? k.fg : k.muted}>
              {d + " d"}
            </Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  const k = useKit();
  return (
    <View style={{ gap: 2, minWidth: 88 }}>
      <Txt size="sm" color={k.muted}>
        {label}
      </Txt>
      <Txt size="2xl" weight="600" num>
        {value}
      </Txt>
    </View>
  );
}

function providerShade(k: Kit, rank: number): string {
  return k.alpha(k.accent, SHADES[Math.min(rank, SHADES.length - 1)]);
}

function RankRow({
  index,
  model,
  provider,
  color,
  value,
  share,
}: {
  index: number;
  model: string;
  provider: string;
  color: string;
  value: string;
  share: number;
}) {
  const k = useKit();
  return (
    <View
      accessible
      accessibilityLabel={"Rank " + index + ", " + provider + " " + model + ", " + value}
      style={{ gap: space[1] }}
    >
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: space[2] }}>
        <View style={{ width: 20 }}>
          <Txt size="sm" num color={k.muted}>
            {String(index)}
          </Txt>
        </View>
        <View style={{ flex: 1, flexDirection: "row", alignItems: "baseline", gap: space[2] }}>
          <Txt size="sm" color={k.muted}>
            {provider}
          </Txt>
          <View style={{ flexShrink: 1 }}>
            <Txt size="base" weight="500" numberOfLines={1}>
              {model}
            </Txt>
          </View>
        </View>
        <Txt size="base" weight="600" num>
          {value}
        </Txt>
      </View>
      <View style={{ paddingLeft: 28 }}>
        <Bar fill={share * 100} color={color} height={6} />
      </View>
    </View>
  );
}

function Ranking({ range }: { range: SpendRange }) {
  const k = useKit();
  const { paid, free, shade } = useMemo(() => {
    const sorted = [...range.models].sort((a, b) => b.cost - a.cost || b.inputTokens - a.inputTokens);
    const totals = new Map<string, number>();
    for (const m of sorted) {
      const p = splitModelId(m.id).provider;
      totals.set(p, (totals.get(p) ?? 0) + m.cost);
    }
    const order = [...totals.entries()].sort((a, b) => b[1] - a[1]).map(([p]) => p);
    return {
      paid: sorted.filter((m) => m.cost > 0),
      free: sorted.filter((m) => m.cost <= 0),
      shade: new Map(order.map((p, i) => [p, i] as const)),
      totals,
    };
  }, [range]);

  const maxCost = paid.length ? paid[0].cost : 1;
  const maxIn = free.length ? Math.max(1, ...free.map((m) => m.inputTokens)) : 1;
  const providers = [...shade.entries()].sort((a, b) => a[1] - b[1]);

  const row = (m: SpendModel, i: number, isPaid: boolean) => {
    const { provider, model } = splitModelId(m.id);
    return (
      <RankRow
        key={m.id}
        index={i + 1}
        model={model}
        provider={provider}
        color={providerShade(k, shade.get(provider) ?? 0)}
        value={isPaid ? formatMoney(m.cost) : formatCompact(m.inputTokens) + " in"}
        share={isPaid ? m.cost / maxCost : m.inputTokens / maxIn}
      />
    );
  };

  return (
    <View style={{ gap: space[4] }}>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: space[4] }}>
        {providers.map(([p, rank]) => (
          <View key={p} style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
            <Dot color={providerShade(k, rank)} />
            <Txt size="sm" color={k.muted}>
              {p}
            </Txt>
          </View>
        ))}
      </View>
      {paid.length > 0 ? (
        <View style={{ gap: space[3] }}>
          {paid.slice(0, SHOWN).map((m, i) => row(m, i, true))}
          {paid.length > SHOWN ? (
            <Txt size="sm" color={k.muted}>
              {"+ " + (paid.length - SHOWN) + " more models with cost"}
            </Txt>
          ) : null}
        </View>
      ) : null}
      {free.length > 0 ? (
        <View style={{ gap: space[3] }}>
          <Txt size="sm" weight="600" color={k.muted}>
            No cost recorded. Ranked by input tokens.
          </Txt>
          {free.slice(0, SHOWN_FREE).map((m, i) => row(m, i, false))}
          {free.length > SHOWN_FREE ? (
            <Txt size="sm" color={k.muted}>
              {"+ " + (free.length - SHOWN_FREE) + " more models without cost"}
            </Txt>
          ) : null}
        </View>
      ) : null}
      {paid.length === 0 && free.length === 0 ? <Note icon="Info">No model usage in this range.</Note> : null}
    </View>
  );
}

export function SpendSection({ dash, now }: { dash: Async<DashboardSnapshot>; now: number }) {
  const k = useKit();
  const [days, setDays] = useState<number>(7);
  const s = dash.data?.opencodeSpend;
  const range = s?.ranges.find((r) => r.days === days);
  return (
    <View style={{ gap: space[3] }}>
      <SectionTitle>OpenCode spend</SectionTitle>
      <Card title="Cost by model" trailing={<Segmented value={days} onChange={setDays} />} gap={space[5]}>
        <Gate
          source={dash}
          pick={s}
          lines={4}
          messages={{ missing: "The opencode binary was not found on the host." }}
        >
          {range ? (
            <View style={{ gap: space[5] }}>
              <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "flex-end", columnGap: space[6], rowGap: space[3] }}>
                <View style={{ gap: 2 }}>
                  <Txt size="sm" color={k.muted}>
                    {"Total, last " + range.days + " days"}
                  </Txt>
                  <Txt size="4xl" weight="700" num>
                    {formatMoney(range.totalCost)}
                  </Txt>
                </View>
                <Stat label="Tokens in" value={formatCompact(range.inputTokens)} />
                <Stat label="Tokens out" value={formatCompact(range.outputTokens)} />
                <Stat label="Cache read" value={formatCompact(range.cacheReadTokens)} />
                <Stat label="Sessions" value={String(range.sessions)} />
              </View>
              <Ranking range={range} />
              {s?.fetchedAt ? (
                <Txt size="sm" color={k.muted}>
                  {"Read " + (formatAgo(s.fetchedAt, now) ?? "")}
                </Txt>
              ) : null}
            </View>
          ) : (
            <Note icon="Info">{"No " + days + " day range in the spend data."}</Note>
          )}
        </Gate>
      </Card>
    </View>
  );
}

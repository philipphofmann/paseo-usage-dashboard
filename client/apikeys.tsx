import { View } from "react-native";
import type { DashboardSnapshot } from "../shared/contract";
import type { Async } from "./data";
import { Gate } from "./gate";
import { clamp, elapsedShare, formatAgo, formatInt, formatMoney, formatPct, formatReset, parseTime } from "./format";
import { space, toneForUsed, useKit, Txt } from "./kit";
import { Meter } from "./meter";
import { Badge, Button, Card, Dot, Grid, Note, SectionTitle } from "./primitives";

type Dash = Async<DashboardSnapshot>;

const LOW_BALANCE_USD = 2;

function DeepSeekCard({ dash, now }: { dash: Dash; now: number }) {
  const k = useKit();
  const s = dash.data?.deepseek;
  const usd = s?.balances.find((b) => b.currency === "USD");
  const primary = usd ?? s?.balances[0];
  const low = primary?.currency === "USD" && primary.total < LOW_BALANCE_USD;
  const tint = s?.state === "ok" && low ? k.alpha(k.warning, 0.1) : undefined;
  return (
    <Card
      title="DeepSeek"
      tint={tint}
      trailing={
        s?.state === "ok" && s.isAvailable != null ? (
          <Badge label={s.isAvailable ? "Available" : "Unavailable"} tone={s.isAvailable ? "ok" : "danger"} />
        ) : undefined
      }
    >
      <Gate
        source={dash}
        pick={s}
        lines={2}
        messages={{ missing: "No DeepSeek key found in the OpenCode auth file." }}
      >
        {primary ? (
          <View style={{ gap: space[3] }}>
            <View style={{ gap: space[1] }}>
              <Txt size="sm" color={k.muted}>
                Balance
              </Txt>
              <Txt size="4xl" weight="700" num color={low ? k.warning : k.fg}>
                {formatMoney(primary.total, primary.currency)}
              </Txt>
              {low ? (
                <Txt size="sm" color={k.warning}>
                  Low balance. Top up soon.
                </Txt>
              ) : null}
            </View>
            <View style={{ gap: space[1] }}>
              {(s?.balances ?? []).map((b) => (
                <View key={b.currency} style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
                  <Txt size="sm" color={k.muted}>
                    {b.currency + " granted / topped up"}
                  </Txt>
                  <Txt size="sm" num>
                    {formatMoney(b.granted, b.currency) + " / " + formatMoney(b.toppedUp, b.currency)}
                  </Txt>
                </View>
              ))}
            </View>
            {s?.fetchedAt ? (
              <Txt size="sm" color={k.muted}>
                {"Read " + (formatAgo(s.fetchedAt, now) ?? "")}
              </Txt>
            ) : null}
          </View>
        ) : (
          <Note icon="Info">The balance list is empty.</Note>
        )}
      </Gate>
    </Card>
  );
}

const SAIA_LABEL = { "10s": "10 seconds", hour: "1 hour", day: "24 hours" } as const;

function SaiaCard({
  dash,
  now,
  checking,
  onCheck,
}: {
  dash: Dash;
  now: number;
  checking: boolean;
  onCheck(): void;
}) {
  const k = useKit();
  const s = dash.data?.saia;
  const observed = parseTime(s?.observedAt);
  return (
    <Card title="SAIA" gap={space[4]}>
      <Gate
        source={dash}
        pick={s}
        messages={{
          not_fetched: "No reading since the daemon started. Check limits to take one.",
          missing: "No SAIA key found in the OpenCode auth file.",
        }}
      >
        {(s?.windows ?? []).map((w) => {
          const stale = parseTime(w.resetsAt) != null && (parseTime(w.resetsAt) as number) <= now;
          // After the reset time the window is full again, so the old count no longer applies.
          const remaining = stale ? w.limit : w.remaining;
          const used = w.limit > 0 ? clamp(((w.limit - remaining) / w.limit) * 100, 0, 100) : null;
          return (
            <Meter
              key={w.id}
              label={SAIA_LABEL[w.id] + " window"}
              usedPct={used}
              tone={toneForUsed(used)}
              valueText={formatInt(remaining) + " / " + formatInt(w.limit)}
              caption={stale ? "window has reset since the reading" : formatReset(w.resetsAt, now)}
              detail={used == null || stale ? null : formatPct(used) + " used"}
              pace={stale ? null : elapsedShare(w.resetsAt, w.durationSeconds, now)}
            />
          );
        })}
      </Gate>
      <View style={{ gap: space[2] }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[3], flexWrap: "wrap" }}>
          <Button
            label={checking ? "Checking" : "Check limits"}
            icon="Gauge"
            onPress={onCheck}
            loading={checking}
            accessibilityLabel="Check SAIA limits. One check costs one SAIA request."
          />
          <View style={{ flex: 1, minWidth: 160 }}>
            <Txt size="sm" color={k.muted}>
              One check costs one SAIA request.
            </Txt>
          </View>
        </View>
        {observed != null ? (
          <Txt size="sm" color={k.muted}>
            {"Reading from " + (formatAgo(s?.observedAt, now) ?? "")}
          </Txt>
        ) : null}
      </View>
    </Card>
  );
}

const DAYS = 30;

function dayColor(k: ReturnType<typeof useKit>, checks: number, answered: number): string {
  if (checks <= 0) return k.raised;
  const r = answered / checks;
  if (r >= 0.99) return k.success;
  if (r >= 0.9) return k.warning;
  return k.danger;
}

type StatusModel = NonNullable<Dash["data"]>["modelStatus"]["models"][number];

function UptimeStrip({ model }: { model: StatusModel }) {
  const k = useKit();
  const days = model.days.slice(-DAYS);
  const slots: (StatusModel["days"][number] | null)[] = [];
  for (let i = 0; i < DAYS - days.length; i += 1) slots.push(null);
  for (const d of days) slots.push(d);
  const checks = days.reduce((a, d) => a + d.checks, 0);
  const answered = days.reduce((a, d) => a + d.answered, 0);
  const pct = checks > 0 ? (answered / checks) * 100 : null;
  return (
    <View
      accessible
      accessibilityLabel={
        model.name + " uptime over " + days.length + " days: " + (pct == null ? "no checks" : formatPct(pct))
      }
      style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}
    >
      <View style={{ flex: 1, flexDirection: "row", gap: 2, height: 16 }}>
        {slots.map((d, i) => (
          <View
            key={i}
            style={{
              flex: 1,
              borderRadius: 2,
              backgroundColor: d ? dayColor(k, d.checks, d.answered) : k.raised,
            }}
          />
        ))}
      </View>
      <View style={{ width: 48, alignItems: "flex-end" }}>
        <Txt size="sm" num color={k.muted}>
          {pct == null ? "n/a" : (Math.round(pct * 10) / 10).toFixed(1) + "%"}
        </Txt>
      </View>
    </View>
  );
}

/** Shown only when the local config file names a status feed. */
function ModelStatusCard({ dash }: { dash: Dash }) {
  const k = useKit();
  const s = dash.data?.modelStatus;
  if (s?.state === "missing") return null;
  return (
    <Card title={s?.label ?? "Model status"} gap={space[4]}>
      <Gate source={dash} pick={s} messages={{}} lines={3}>
        {(s?.models ?? []).length === 0 ? (
          <Note icon="Info">The status feed lists no models.</Note>
        ) : (
          (s?.models ?? []).map((m) => (
            <View key={m.id} style={{ gap: space[2] }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: space[2] }}>
                <Dot color={m.state === "up" ? k.success : k.danger} />
                <View style={{ flex: 1 }}>
                  <Txt size="base" weight="500" numberOfLines={1}>
                    {m.name}
                  </Txt>
                </View>
                <Txt size="sm" num color={k.muted}>
                  {m.lastMs == null ? "no latency" : Math.round(m.lastMs) + " ms"}
                </Txt>
              </View>
              <UptimeStrip model={m} />
            </View>
          ))
        )}
        {(s?.models ?? []).length > 0 ? (
          <Txt size="sm" color={k.muted}>
            Last 30 days, one cell per day. Green means all checks answered.
          </Txt>
        ) : null}
      </Gate>
    </Card>
  );
}

export function ApiKeysSection({
  dash,
  now,
  checkingSaia,
  onCheckSaia,
}: {
  dash: Dash;
  now: number;
  checkingSaia: boolean;
  onCheckSaia(): void;
}) {
  return (
    <View style={{ gap: space[3] }}>
      <SectionTitle>API keys</SectionTitle>
      <Grid>
        <DeepSeekCard dash={dash} now={now} />
        <SaiaCard dash={dash} now={now} checking={checkingSaia} onCheck={onCheckSaia} />
        <ModelStatusCard dash={dash} />
      </Grid>
    </View>
  );
}

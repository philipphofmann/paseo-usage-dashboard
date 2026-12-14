import { View } from "react-native";
import { Icon, ProviderIcon } from "@getpaseo/plugin/client/ui";
import type { SubscriptionsSection as Section, UsageReportCard } from "../shared/contract";
import type { Async } from "./data";
import { elapsedShare, formatAgo, formatCompact, formatDuration, formatMoney, formatPct, formatReset, parseTime } from "./format";
import { space, toneForUsed, useKit, Txt } from "./kit";
import { Meter, paceDetail } from "./meter";
import { Badge, Card, Grid, Note, SectionTitle, SkeletonBlock } from "./primitives";

type Usage = UsageReportCard;
type UsageWindow = Usage["windows"][number];
type UsageBalance = Usage["balances"][number];

function usedOf(w: UsageWindow): number | null {
  return w.usedPct;
}

function WindowMeter({ w, now }: { w: UsageWindow; now: number }) {
  const used = usedOf(w);
  const pace = elapsedShare(w.resetsAt, w.durationSeconds ?? undefined, now);
  const detail = paceDetail(used, pace);
  return (
    <Meter
      label={w.label}
      usedPct={used}
      tone={toneForUsed(used)}
      valueText={used == null ? "n/a" : formatPct(used)}
      caption={formatReset(w.resetsAt, now)}
      detail={detail?.text ?? null}
      detailTone={detail?.tone}
      pace={pace}
    />
  );
}

function balanceText(b: UsageBalance): string {
  const fmt = (n: number) => (b.unit === "usd" ? formatMoney(n) : formatCompact(n) + " " + b.unit);
  if (b.remaining != null && b.limit != null) return fmt(b.remaining) + " of " + fmt(b.limit);
  if (b.remaining != null) return fmt(b.remaining) + " left";
  if (b.used != null) return fmt(b.used) + " used";
  return "n/a";
}

function Row({ label, value }: { label: string; value: string }) {
  const k = useKit();
  return (
    <View style={{ flexDirection: "row", justifyContent: "space-between", gap: space[3] }}>
      <Txt size="sm" color={k.muted}>
        {label}
      </Txt>
      <Txt size="sm" num>
        {value}
      </Txt>
    </View>
  );
}

function UsageCard({ u, now }: { u: Usage; now: number }) {
  const k = useKit();
  const windows = u.windows;
  const balances = u.balances;
  const details = u.details;
  const ago = formatAgo(u.fetchedAt, now);
  return (
    <Card
      title={u.sourceLabel}
      icon={<ProviderIcon provider={u.sourceId} size={18} color={k.fg} />}
      trailing={u.planLabel ? <Badge label={u.planLabel} tone="neutral" /> : undefined}
      gap={space[4]}
    >
      {u.status === "error" ? (
        <Note icon="TriangleAlert" tone="danger">
          {u.error ?? "The usage read failed without a message."}
        </Note>
      ) : null}
      {u.status === "unavailable" ? <Note icon="Info">{u.error ?? "No quota is available."}</Note> : null}
      {u.refreshError ? (
        <Note icon="TriangleAlert" tone="danger">
          {"The refresh failed, so this is the earlier reading. " + u.refreshError}
        </Note>
      ) : null}
      {u.status === "not_fetched" ? (
        <Note icon="Info">This source reads only on request. Press Refresh to get a reading.</Note>
      ) : null}
      {u.status === "available" && windows.length === 0 && balances.length === 0 ? (
        <Note icon="Info">This account reports no usage windows.</Note>
      ) : null}
      {windows.map((w) => (
        <WindowMeter key={w.id} w={w} now={now} />
      ))}
      {balances.length > 0 ? (
        <View style={{ gap: space[1] }}>
          {balances.map((b) => (
            <Row key={b.id} label={b.label} value={balanceText(b)} />
          ))}
        </View>
      ) : null}
      {details.length > 0 ? (
        <View style={{ gap: space[1] }}>
          {details.map((d) => (
            <Row key={d.id} label={d.label} value={d.value} />
          ))}
        </View>
      ) : null}
      {ago || u.accountLabel ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: space[1] }}>
          <Icon name="Clock" size={12} color={k.muted} />
          <Txt size="sm" color={k.muted}>
            {[u.accountLabel, ago ? "read " + ago : null, u.manual ? "manual refresh" : null].filter(Boolean).join(" · ")}
          </Txt>
        </View>
      ) : null}
    </Card>
  );
}

export function SubscriptionsSection({ subs, now }: { subs: Async<Section>; now: number }) {
  const dash = subs;
  const section = subs.data;
  const list = section?.reports ?? [];
  const usage = {
    data: section,
    loading: dash.loading,
    error: dash.error ?? (section && section.state !== "ok" ? (section.error ?? "Paseo usage is not available.") : null),
  };
  return (
    <View style={{ gap: space[3] }}>
      <SectionTitle>Subscriptions</SectionTitle>
      {usage.loading && !usage.data ? (
        <Grid maxColumns={2}>
          {[0, 1].map((i) => (
            <Card key={i}>
              <SkeletonBlock lines={3} />
            </Card>
          ))}
        </Grid>
      ) : usage.error && list.length === 0 ? (
        <Card>
          <Note icon="TriangleAlert" tone="danger">
            {usage.error}
          </Note>
        </Card>
      ) : list.length === 0 ? (
        <Card>
          <Note icon="Info">Paseo reports no subscription usage for this host.</Note>
        </Card>
      ) : (
        <Grid maxColumns={2}>
          {list.map((u) => (
            <UsageCard key={u.id} u={u} now={now} />
          ))}
        </Grid>
      )}
    </View>
  );
}

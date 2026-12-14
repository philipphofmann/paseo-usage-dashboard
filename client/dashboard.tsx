import { View } from "react-native";
import type { PluginScreenProps } from "@getpaseo/plugin/client";
import { ScrollView } from "@getpaseo/plugin/client/ui";
import { ApiKeysSection } from "./apikeys";
import { useDashboardData } from "./data";
import { formatAgo } from "./format";
import { KitProvider, space, useKit, Txt } from "./kit";
import { LocalSection } from "./local";
import { Button, Note, useNow } from "./primitives";
import { SpendSection } from "./spend";
import { StatusStrip } from "./status";
import { SubscriptionsSection } from "./subscriptions";

function Header({
  updatedAt,
  now,
  refreshing,
  onRefresh,
  failed,
}: {
  updatedAt: number | null;
  now: number;
  refreshing: boolean;
  onRefresh(): void;
  failed: boolean;
}) {
  const k = useKit();
  const ago = updatedAt == null ? null : formatAgo(new Date(updatedAt).toISOString(), now);
  const sub = refreshing ? "Refreshing" : ago ? (ago === "just now" ? "updated just now" : "updated " + ago) : "not loaded yet";
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space[3] }}>
      <View style={{ gap: 2, flex: 1 }}>
        <Txt size="3xl" weight="700">
          Usage
        </Txt>
        <Txt size="sm" color={failed ? k.danger : k.muted} num>
          {failed ? "Last refresh failed. " + sub : sub}
        </Txt>
      </View>
      <Button
        label={refreshing ? "Refreshing" : "Refresh"}
        icon="RefreshCw"
        onPress={onRefresh}
        loading={refreshing}
        accessibilityLabel="Refresh all usage data"
      />
    </View>
  );
}

function Body() {
  const k = useKit();
  const data = useDashboardData();
  const now = useNow(30000);
  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: k.bg }}
      contentContainerStyle={{ padding: k.compact ? space[4] : space[6] }}
    >
      <View style={{ width: "100%", maxWidth: 1240, alignSelf: "center", gap: space[6] }}>
        <Header
          updatedAt={data.updatedAt}
          now={now}
          refreshing={data.refreshing}
          onRefresh={data.refresh}
          failed={data.refreshFailed}
        />
        <StatusStrip providers={data.providers} />
        <SubscriptionsSection subs={data.subs} now={now} />
        <ApiKeysSection dash={data.dash} now={now} checkingSaia={data.checkingSaia} onCheckSaia={data.checkSaia} />
        <LocalSection dash={data.dash} />
        <SpendSection dash={data.dash} now={now} />
        <View style={{ gap: space[1], paddingTop: space[2] }}>
          <Note icon="Info">RAI has no quota API, so no usage is shown for it.</Note>
          <Note icon="Info">Copilot quota is not shown.</Note>
        </View>
      </View>
    </ScrollView>
  );
}

export function DashboardScreen({ theme, layout }: PluginScreenProps) {
  return (
    <KitProvider theme={theme} compact={layout.compact}>
      <Body />
    </KitProvider>
  );
}

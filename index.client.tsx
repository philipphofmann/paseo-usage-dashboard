import type { PluginClientContext, PluginSidebarItemProps } from "@getpaseo/plugin/client";
import { SidebarRow } from "@getpaseo/plugin/client/ui";
import { DashboardScreen } from "./client/dashboard";

const SCREEN_ID = "dashboard";

function UsageItem({ currentScreen, openScreen }: PluginSidebarItemProps) {
  return (
    <SidebarRow
      icon="Gauge"
      label="Usage"
      active={currentScreen?.screenId === SCREEN_ID}
      onPress={() => openScreen({ screenId: SCREEN_ID })}
    />
  );
}

export default function contribute(client: PluginClientContext) {
  client.addScreen({ id: SCREEN_ID, title: "Usage", Component: DashboardScreen });
  client.addSidebarFooterItem({ id: "usage", title: "Usage", Component: UsageItem });
  client.addCommandCenterItem({
    id: "open-dashboard",
    title: "Open usage dashboard",
    icon: "Gauge",
    keywords: ["usage", "limits", "balance", "cost", "quota", "spend"],
    context: "global",
    onSelect: ({ openScreen }) => openScreen({ screenId: SCREEN_ID }),
  });
  return () => {};
}

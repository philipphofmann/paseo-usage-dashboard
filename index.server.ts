import type { PluginServerContext } from "@getpaseo/plugin/server";
import { readDashboardRpc, readSubscriptionsRpc } from "./shared/contract";
import { readDashboard, readSubscriptions } from "./server/dashboard";
import { registerUsageSources } from "./server/sources";

export default function contribute(server: PluginServerContext) {
  server.handle(readDashboardRpc, (input) => readDashboard(input));
  server.handle(readSubscriptionsRpc, (input) => readSubscriptions(input));
  registerUsageSources(server);
  return () => {};
}

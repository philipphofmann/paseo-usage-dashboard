import { useMemo } from "react";
import { usePaseo, useRpc } from "@getpaseo/plugin/client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  readDashboardRpc,
  readSubscriptionsRpc,
  type DashboardSnapshot,
  type SubscriptionsSection,
} from "../shared/contract";
import { parseTime } from "./format";

type PaseoApi = ReturnType<typeof usePaseo>;
export type ProviderSnapshot = Awaited<ReturnType<PaseoApi["providers"]["snapshot"]>>;

export const REFRESH_MS = 5 * 60 * 1000;

const KEY_DASH = ["usage-dashboard", "read"] as const;
const KEY_SUBS = ["usage-dashboard", "subscriptions"] as const;
const KEY_PROVIDERS = ["usage-dashboard", "providers"] as const;

export function errorText(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === "string") return error;
  return "Unknown error";
}

export interface Async<T> {
  data: T | undefined;
  loading: boolean;
  error: string | null;
}

export interface DashboardData {
  dash: Async<DashboardSnapshot>;
  subs: Async<SubscriptionsSection>;
  providers: Async<ProviderSnapshot>;
  /** Latest fetch time across both sources, in ms. */
  updatedAt: number | null;
  refreshing: boolean;
  refreshFailed: boolean;
  refresh(): void;
  checkingSaia: boolean;
  checkSaia(): void;
}

export function useDashboardData(): DashboardData {
  const paseo = usePaseo();
  const read = useRpc(readDashboardRpc);
  const readSubs = useRpc(readSubscriptionsRpc);
  const qc = useQueryClient();

  const dashQ = useQuery({
    queryKey: KEY_DASH,
    queryFn: () => read({ force: false, refreshSaia: false }),
    refetchInterval: REFRESH_MS,
    retry: 1,
  });
  const subsQ = useQuery({
    queryKey: KEY_SUBS,
    queryFn: () => readSubs({ force: false }),
    refetchInterval: REFRESH_MS,
    retry: 1,
  });
  const providersQ = useQuery({
    queryKey: KEY_PROVIDERS,
    queryFn: () => paseo.providers.snapshot(),
    refetchInterval: REFRESH_MS,
    retry: 1,
  });

  const refreshM = useMutation({
    mutationFn: async () => {
      const dash = read({ force: true, refreshSaia: false }).then((d) => {
        qc.setQueryData(KEY_DASH, d);
      });
      // providers.refresh re-probes the providers before the snapshot is read again.
      const builtin = paseo.providers
        .refresh()
        .catch(() => undefined)
        .then(() => paseo.providers.snapshot().then((s) => qc.setQueryData(KEY_PROVIDERS, s)));
      const subs = readSubs({ force: true }).then((s) => {
        qc.setQueryData(KEY_SUBS, s);
      });
      const results = await Promise.allSettled([dash, subs, builtin]);
      for (const r of results) if (r.status === "rejected") throw r.reason;
    },
  });

  const saiaM = useMutation({
    mutationFn: async () => {
      const d = await read({ force: false, refreshSaia: true });
      qc.setQueryData(KEY_DASH, d);
    },
  });

  const updatedAt = useMemo(() => {
    const times = [
      parseTime(dashQ.data?.fetchedAt),
      ...Object.values(providersQ.data?.fetchedAt ?? {}).map((t) => parseTime(t)),
    ].filter((t): t is number => t != null);
    return times.length ? Math.max(...times) : null;
  }, [dashQ.data, providersQ.data]);

  return {
    dash: { data: dashQ.data, loading: dashQ.isPending, error: dashQ.error ? errorText(dashQ.error) : null },
    subs: { data: subsQ.data, loading: subsQ.isPending, error: subsQ.error ? errorText(subsQ.error) : null },
    providers: {
      data: providersQ.data,
      loading: providersQ.isPending,
      error: providersQ.error ? errorText(providersQ.error) : null,
    },
    updatedAt,
    refreshing: refreshM.isPending,
    refreshFailed: refreshM.isError,
    refresh: () => refreshM.mutate(),
    checkingSaia: saiaM.isPending,
    checkSaia: () => saiaM.mutate(),
  };
}

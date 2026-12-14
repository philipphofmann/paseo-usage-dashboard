import type { ReactNode } from "react";
import type { SectionState } from "../shared/contract";
import type { Async } from "./data";
import { Note, SkeletonBlock } from "./primitives";

export interface SectionLike {
  state: SectionState;
  error?: string;
}

/**
 * Renders loading, error, missing, not_fetched and offline as skeleton or one line.
 * Children render only for state "ok".
 */
export function Gate({
  source,
  pick,
  messages,
  lines = 3,
  children,
}: {
  source: Async<unknown>;
  /** The section from the loaded data, or undefined before data exists. */
  pick: SectionLike | undefined;
  messages: Partial<Record<SectionState, string>>;
  lines?: number;
  children: ReactNode;
}) {
  if (!pick) {
    if (source.error) return <Note icon="TriangleAlert" tone="danger">{source.error}</Note>;
    return <SkeletonBlock lines={lines} />;
  }
  if (pick.state === "error") {
    return (
      <Note icon="TriangleAlert" tone="danger">
        {pick.error ?? "The read failed without a message."}
      </Note>
    );
  }
  if (pick.state !== "ok") {
    return <Note icon="Info">{messages[pick.state] ?? "No data for this section."}</Note>;
  }
  return <>{children}</>;
}

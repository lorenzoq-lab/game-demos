"use client";
// The panel host: starts this tab's guest session, polls one table about once
// a second, sends the panel's actions, and draws the game's panel inside the
// table's skin (its tokens as CSS variables on the wrapper). The game shows as
// it is: no bar or frame of the site's around it. Only a problem (the server
// out of reach, the table gone, files that won't load) shows a notice, over
// the game so it doesn't move it. The same panel mounts in VCW's rail, where
// VCW is the host. A panel may ask to open another of its game's tables
// (openTable, from the page).
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
} from "react";
import type { ActionRequest, TableResponse, TableViewBase } from "@casino/sdk";
import type { PanelProps } from "@game-demos/shared/panel";
import { translator } from "@/i18n/t";
import { ApiError, actAt, readTable, session } from "./api";
import type { HostedMedia } from "./media";
import { useAssets } from "./use-assets";

const POLL_MS = 1_000;

export interface HostedTable {
  tableId: string;
  /** The resolved skin's tokens and game colours, as CSS custom properties. */
  skinStyle: Record<string, string>;
  skinId: string;
  /** The site's host wording and the game's, after the skin's overrides. */
  dictionary: Record<string, string>;
  /** The game's files for this skin; null for a game with no asset keys. */
  media: HostedMedia | null;
  /** All the game's table ids, the ones a panel may open. */
  tableIds: string[];
}

export function TableHost<V extends TableViewBase>({
  tableId,
  skinStyle,
  skinId,
  dictionary,
  media,
  Panel,
  openTable,
}: Omit<HostedTable, "tableIds"> & {
  Panel: ComponentType<PanelProps<V>>;
  /** Opens another of the game's tables (PanelProps.openTable). */
  openTable?: (tableId: string) => void;
}) {
  const t = useMemo(() => translator(dictionary), [dictionary]);
  const assets = useAssets(media);
  const [response, setResponse] = useState<TableResponse<V> | null>(null);
  const [playerId, setPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [problem, setProblem] = useState<"offline" | "gone" | null>(null);
  const token = useRef<string | null>(null);
  const skew = useRef(0);

  const accept = useCallback((next: TableResponse) => {
    skew.current = next.serverTime - Date.now();
    setResponse(next as TableResponse<V>);
    setProblem(null);
  }, []);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const poll = async (): Promise<void> => {
      try {
        if (!token.current) {
          const s = await session();
          token.current = s.token;
          setPlayerId(s.playerId);
        }
        let next = await readTable(tableId, token.current);
        // No balance for a token we sent: the server restarted and forgot
        // this tab's session, so start a new one.
        if (next.balance === null) {
          const s = await session(true);
          token.current = s.token;
          setPlayerId(s.playerId);
          next = await readTable(tableId, s.token);
        }
        if (!stopped) accept(next);
      } catch (err) {
        if (!stopped)
          setProblem(
            err instanceof ApiError && err.status === 404 ? "gone" : "offline"
          );
      }
      if (!stopped) timer = setTimeout(() => void poll(), POLL_MS);
    };
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [tableId, accept]);

  const act = useCallback(
    async (action: ActionRequest): Promise<void> => {
      const send = async (fresh: boolean): Promise<void> => {
        const s = await session(fresh);
        token.current = s.token;
        setPlayerId(s.playerId);
        accept(await actAt(tableId, action, s.token));
      };
      try {
        try {
          await send(false);
        } catch (err) {
          // The server restarted and forgot this tab's session: start a new one.
          if (err instanceof ApiError && err.status === 401) await send(true);
          else throw err;
        }
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : String(err));
      }
    },
    [tableId, accept]
  );

  const serverNow = useCallback(() => Date.now() + skew.current, []);

  return (
    <div
      style={skinStyle as CSSProperties}
      className="min-h-dvh bg-bg font-body text-text"
      data-testid="host.table"
      data-skin={skinId}
    >
      {problem || assets.problem ? (
        <div className="pointer-events-none fixed inset-x-0 top-2 z-50 flex flex-col items-center gap-2 px-4">
          {problem ? (
            <p
              role="status"
              className="rounded-md border border-border bg-surface px-3 py-2 text-danger"
            >
              {t(problem === "gone" ? "site.host.gone" : "site.host.offline")}
            </p>
          ) : null}
          {assets.problem ? (
            <p
              role="status"
              className="rounded-md border border-border bg-surface px-3 py-2 text-danger"
              data-testid="host.media"
              title={assets.problem}
            >
              {t("site.host.media")}
            </p>
          ) : null}
        </div>
      ) : null}
      {response ? (
        <Panel
          view={response.table}
          names={response.names}
          playerId={playerId}
          balance={response.balance}
          serverNow={serverNow}
          act={act}
          error={error}
          t={t}
          assets={assets}
          openTable={openTable}
        />
      ) : problem === null ? (
        <p className="mx-auto max-w-3xl px-4 py-8 text-text-muted">
          {t("site.host.loading")}
        </p>
      ) : null}
    </div>
  );
}

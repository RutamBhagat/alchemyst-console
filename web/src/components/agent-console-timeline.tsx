"use client";

import { useDeferredValue, useEffect, useMemo, useRef } from "react";

import { useVirtualizer } from "@tanstack/react-virtual";

import {
  useAgentConsoleStore,
  useAgentConsoleStoreApi,
} from "@/components/agent-console-store-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@/components/ui/sidebar";
import type { TimelineEventType, TimelineRow } from "@/lib/agent-console-store";
import { cn } from "@/lib/utils";

const FILTER_TYPES: TimelineEventType[] = [
  "token_group",
  "tool_call",
  "tool_result",
  "context_snapshot",
  "ping",
  "pong",
  "stream_end",
  "error",
];

export function AgentConsoleTimelineSidebar() {
  const rowOrder = useAgentConsoleStore((state) => state.timeline.rowOrder);
  const rowsById = useAgentConsoleStore((state) => state.timeline.rowsById);
  const filterTypes = useAgentConsoleStore(
    (state) => state.timeline.filterTypes,
  );
  const search = useAgentConsoleStore((state) => state.timeline.search);
  const expandedRowIds = useAgentConsoleStore(
    (state) => state.timeline.expandedRowIds,
  );
  const selectedTimelineRowId = useAgentConsoleStore(
    (state) => state.selection.selectedTimelineRowId,
  );
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const shouldStickToBottomRef = useRef(true);
  const deferredSearch = useDeferredValue(search);
  const visibleRowIds = useMemo(
    () =>
      rowOrder.filter((rowId) => {
        const row = rowsById[rowId];
        if (!row) {
          return false;
        }

        if (filterTypes.length > 0 && !filterTypes.includes(row.kind)) {
          return false;
        }

        const query = deferredSearch.trim().toLowerCase();
        return query.length === 0
          ? true
          : timelineRowSearchText(row).toLowerCase().includes(query);
      }),
    [deferredSearch, filterTypes, rowOrder, rowsById],
  );
  const virtualizer = useVirtualizer({
    count: visibleRowIds.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (index) =>
      timelineRowHeight(rowsById[visibleRowIds[index] ?? ""], expandedRowIds),
    overscan: 8,
  });

  useEffect(() => {
    if (!shouldStickToBottomRef.current || visibleRowIds.length === 0) {
      return;
    }

    virtualizer.scrollToIndex(visibleRowIds.length - 1, { align: "end" });
  }, [visibleRowIds.length, virtualizer]);

  useEffect(() => {
    if (!selectedTimelineRowId) {
      return;
    }

    const index = visibleRowIds.indexOf(selectedTimelineRowId);
    if (index >= 0) {
      shouldStickToBottomRef.current = false;
      virtualizer.scrollToIndex(index, { align: "center" });
    }
  }, [selectedTimelineRowId, visibleRowIds, virtualizer]);

  return (
    <Sidebar side="left" collapsible="offcanvas">
      <SidebarHeader>
        <div className="space-y-2 px-2 py-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Trace Timeline</h2>
            <Badge variant="secondary">
              {visibleRowIds.length}/{rowOrder.length} rows
            </Badge>
          </div>
          <TimelineFilterBar filterTypes={filterTypes} search={search} />
        </div>
      </SidebarHeader>
      <SidebarContent
        ref={scrollRef}
        className="overflow-auto"
        onScroll={(event) => {
          const element = event.currentTarget;
          const distanceFromBottom =
            element.scrollHeight - element.scrollTop - element.clientHeight;
          shouldStickToBottomRef.current = distanceFromBottom < 96;
        }}
      >
        <div
          className="relative w-full"
          style={{ height: `${virtualizer.getTotalSize()}px` }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const rowId = visibleRowIds[virtualRow.index];
            if (!rowId) {
              return null;
            }

            return (
              <div
                key={virtualRow.key}
                className="absolute top-0 left-0 w-full"
                style={{
                  height: `${virtualRow.size}px`,
                  transform: `translateY(${virtualRow.start}px)`,
                }}
              >
                <TimelineRowView rowId={rowId} />
              </div>
            );
          })}
        </div>
      </SidebarContent>
    </Sidebar>
  );
}

function TimelineFilterBar({
  filterTypes,
  search,
}: {
  filterTypes: TimelineEventType[];
  search: string;
}) {
  const store = useAgentConsoleStoreApi();

  return (
    <div className="space-y-2">
      <Input
        value={search}
        onChange={(event) =>
          store.getState().actions.setTimelineSearch(event.currentTarget.value)
        }
        placeholder="Search protocol rows..."
      />
      <div className="flex flex-wrap gap-1">
        {FILTER_TYPES.map((type) => {
          const active = filterTypes.includes(type);
          return (
            <Button
              key={type}
              type="button"
              size="xs"
              variant={active ? "default" : "outline"}
              onClick={() =>
                store.getState().actions.toggleTimelineFilterType(type)
              }
            >
              {timelineTypeLabel(type)}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

function TimelineRowView({ rowId }: { rowId: string }) {
  const row = useAgentConsoleStore((state) => state.timeline.rowsById[rowId]);
  const expanded = useAgentConsoleStore((state) =>
    state.timeline.expandedRowIds.includes(rowId),
  );
  const selected = useAgentConsoleStore(
    (state) => state.selection.selectedTimelineRowId === rowId,
  );
  const store = useAgentConsoleStoreApi();

  if (!row) {
    return null;
  }

  const canExpand = row.kind === "token_group";

  return (
    <button
      type="button"
      className={cn(
        "group/timeline-row hover:bg-muted/60 focus-visible:ring-ring h-full w-full overflow-hidden border-b px-3 py-2 text-left text-sm transition-colors focus-visible:ring-2 focus-visible:outline-none",
        selected && "bg-muted ring-ring/50 ring-1",
        row.kind === "tool_result" && "pl-6",
      )}
      data-timeline-row-id={row.id}
      onClick={() => {
        store.getState().actions.selectTimelineRow(row.id);
        if (row.kind === "context_snapshot") {
          store
            .getState()
            .actions.selectContextSnapshotBySeq(row.contextId, row.seq);
        }
        if ("targetBlockId" in row) {
          document
            .querySelector(
              `[data-stream-block-id="${CSS.escape(row.targetBlockId)}"]`,
            )
            ?.scrollIntoView({ block: "center", behavior: "smooth" });
        }
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 truncate font-medium">
          {canExpand ? (
            <span className="text-muted-foreground w-3">
              {expanded ? "v" : ">"}
            </span>
          ) : null}
          <span className="min-w-0 truncate">{timelineTitle(row)}</span>
        </span>
        <Badge variant="outline" className="font-mono">
          {timelineSeq(row)}
        </Badge>
      </div>
      <TimelineRowDetail row={row} expanded={expanded} />
      {canExpand ? (
        <span
          className="text-muted-foreground hover:text-foreground mt-1 inline-flex text-[11px]"
          onClick={(event) => {
            event.stopPropagation();
            store.getState().actions.toggleTimelineRowExpanded(row.id);
          }}
        >
          {expanded ? "Collapse text" : "Expand full text"}
        </span>
      ) : null}
    </button>
  );
}

function TimelineRowDetail({
  row,
  expanded,
}: {
  row: TimelineRow;
  expanded: boolean;
}) {
  if (row.kind === "token_group") {
    return (
      <p
        className={cn(
          "text-muted-foreground mt-1 text-xs leading-5 whitespace-pre-wrap",
          expanded ? "max-h-24 overflow-auto pr-1" : "line-clamp-2",
        )}
      >
        {row.text}
      </p>
    );
  }

  if (row.kind === "tool_call") {
    return (
      <p className="text-muted-foreground mt-1 line-clamp-2 text-xs leading-5">
        <span className="font-mono">{row.callId}</span> · {row.argsSummary}
      </p>
    );
  }

  if (row.kind === "tool_result") {
    return (
      <p className="text-muted-foreground mt-1 line-clamp-2 text-xs leading-5">
        result for <span className="font-mono">{row.callId}</span> ·{" "}
        {row.resultSummary}
      </p>
    );
  }

  if (row.kind === "context_snapshot") {
    return (
      <p className="text-muted-foreground mt-1 truncate font-mono text-xs leading-5">
        {row.contextId}
      </p>
    );
  }

  return null;
}

function timelineTitle(row: TimelineRow): string {
  if (row.kind === "token_group") {
    return `Streamed ${row.tokenCount} tokens (${formatDuration(row)})`;
  }

  if (row.kind === "tool_call") {
    return `Tool call · ${row.toolName}`;
  }

  if (row.kind === "tool_result") {
    return "Tool result";
  }

  return row.kind.replace("_", " ");
}

function timelineSeq(row: TimelineRow): string {
  if (row.kind === "token_group") {
    return `${row.startSeq}-${row.endSeq}`;
  }

  return `#${row.seq}`;
}

function timelineTypeLabel(type: TimelineEventType): string {
  return type === "token_group" ? "tokens" : type.replace("_", " ");
}

function formatDuration(row: Extract<TimelineRow, { kind: "token_group" }>) {
  const durationMs = Math.max(0, row.endedAtMs - row.startedAtMs);
  return `${(durationMs / 1000).toFixed(1)}s`;
}

function timelineRowSearchText(row: TimelineRow): string {
  if (row.kind === "token_group") {
    return `${row.kind} ${row.streamId} ${row.text}`;
  }

  if (row.kind === "tool_call") {
    return `${row.kind} ${row.callId} ${row.toolName} ${row.argsSummary}`;
  }

  if (row.kind === "tool_result") {
    return `${row.kind} ${row.callId} ${row.resultSummary}`;
  }

  if (row.kind === "context_snapshot") {
    return `${row.kind} ${row.contextId}`;
  }

  return row.kind;
}

function timelineRowHeight(
  row: TimelineRow | undefined,
  expandedRowIds: string[],
): number {
  if (!row) {
    return 72;
  }

  if (row.kind === "token_group") {
    return expandedRowIds.includes(row.id) ? 168 : 104;
  }

  if (row.kind === "tool_call" || row.kind === "tool_result") {
    return 84;
  }

  if (row.kind === "context_snapshot") {
    return 68;
  }

  return 48;
}

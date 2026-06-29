"use client";

import { useRef } from "react";

import { useVirtualizer } from "@tanstack/react-virtual";

import { useAgentConsoleStore } from "@/components/agent-console-store-provider";
import { Badge } from "@/components/ui/badge";
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
} from "@/components/ui/sidebar";
import type { TimelineRow } from "@/lib/agent-console-store";

export function AgentConsoleTimelineSidebar() {
  const rowOrder = useAgentConsoleStore((state) => state.timeline.rowOrder);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const virtualizer = useVirtualizer({
    count: rowOrder.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => 80,
    overscan: 8,
  });

  return (
    <Sidebar side="left" collapsible="offcanvas">
      <SidebarHeader>
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <h2 className="text-sm font-medium">Trace Timeline</h2>
          <Badge variant="secondary">{rowOrder.length} rows</Badge>
        </div>
      </SidebarHeader>
      <SidebarContent ref={scrollRef} className="overflow-auto">
        <div
          className="relative w-full"
          style={{ height: `${virtualizer.getTotalSize()}px` }}
        >
          {virtualizer.getVirtualItems().map((virtualRow) => {
            const rowId = rowOrder[virtualRow.index];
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

function TimelineRowView({ rowId }: { rowId: string }) {
  const row = useAgentConsoleStore((state) => state.timeline.rowsById[rowId]);

  if (!row) {
    return null;
  }

  return (
    <div className="h-20 overflow-hidden border-b px-2 py-2.5 text-sm">
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 truncate font-medium">
          {timelineTitle(row)}
        </span>
        <Badge variant="outline" className="font-mono">
          {timelineSeq(row)}
        </Badge>
      </div>
      {"text" in row ? (
        <p className="text-muted-foreground mt-1 line-clamp-2 text-xs leading-5">
          {row.text}
        </p>
      ) : null}
    </div>
  );
}

function timelineTitle(row: TimelineRow): string {
  if (row.kind === "token_group") {
    return `Tokens · ${row.streamId}`;
  }

  return row.kind.replace("_", " ");
}

function timelineSeq(row: TimelineRow): string {
  if (row.kind === "token_group") {
    return `${row.startSeq}-${row.endSeq}`;
  }

  return `#${row.seq}`;
}

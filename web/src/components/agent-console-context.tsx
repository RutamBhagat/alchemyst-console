"use client";

import { useState } from "react";

import {
  ChevronLeft,
  ChevronRight,
  FileJson,
  GitCompareArrows,
  Maximize2,
  Minimize2,
} from "lucide-react";

import {
  useAgentConsoleStore,
  useAgentConsoleStoreApi,
} from "@/components/agent-console-store-provider";
import { ContextDiff, JsonBlock } from "@/components/agent-console-json";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
} from "@/components/ui/sidebar";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

export function AgentConsoleContextSidebar({
  isExpanded,
  onExpandedChange,
}: {
  isExpanded: boolean;
  onExpandedChange: (isExpanded: boolean) => void;
}) {
  const [contextView, setContextView] = useState<"diff" | "json">("diff");
  const store = useAgentConsoleStoreApi();
  const contexts = useAgentConsoleStore((state) => state.context.contexts);
  const selectedContextId = useAgentConsoleStore(
    (state) => state.context.selectedContextId,
  );
  const selectedSnapshotIndex = useAgentConsoleStore(
    (state) => state.context.selectedSnapshotIndex,
  );
  const selectedContext = useAgentConsoleStore((state) =>
    selectedContextId ? state.context.contexts[selectedContextId] : undefined,
  );
  const snapshot = selectedContext?.snapshots[selectedSnapshotIndex];
  const previousSnapshot =
    selectedSnapshotIndex > 0
      ? selectedContext?.snapshots[selectedSnapshotIndex - 1]
      : undefined;
  const contextIds = Object.keys(contexts);
  const snapshotCount = selectedContext?.snapshots.length ?? 0;
  const canSelectPreviousSnapshot = selectedSnapshotIndex > 0;
  const canSelectNextSnapshot = selectedSnapshotIndex < snapshotCount - 1;

  return (
    <Sidebar side="right" collapsible="offcanvas">
      <SidebarHeader>
        <div className="space-y-2 px-2 py-1">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-medium">Context</h2>
            <div className="flex min-w-0 items-center gap-1.5">
              <Badge variant="secondary">
                {selectedContextId ?? "No snapshot"}
              </Badge>
              {previousSnapshot ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Button
                        aria-label={
                          contextView === "json"
                            ? "Show context diff"
                            : "Show raw JSON"
                        }
                        variant="ghost"
                        size="icon-sm"
                        onClick={() =>
                          setContextView(
                            contextView === "json" ? "diff" : "json",
                          )
                        }
                      >
                        {contextView === "json" ? (
                          <GitCompareArrows />
                        ) : (
                          <FileJson />
                        )}
                      </Button>
                    }
                  />
                  <TooltipContent>
                    {contextView === "json"
                      ? "Show context diff"
                      : "Show raw JSON"}
                  </TooltipContent>
                </Tooltip>
              ) : null}
              <Tooltip>
                <TooltipTrigger
                  render={
                    <Button
                      aria-label={
                        isExpanded
                          ? "Restore context panel width"
                          : "Expand context panel"
                      }
                      variant="ghost"
                      size="icon-sm"
                      onClick={() => onExpandedChange(!isExpanded)}
                    >
                      {isExpanded ? <Minimize2 /> : <Maximize2 />}
                    </Button>
                  }
                />
                <TooltipContent>
                  {isExpanded ? "Restore context panel" : "Expand context panel"}
                </TooltipContent>
              </Tooltip>
            </div>
          </div>

          {contextIds.length > 0 ? (
            <div className="grid gap-2">
              {contextIds.length > 1 ? (
                <div className="grid gap-1 text-xs">
                  <span className="text-muted-foreground">Context ID</span>
                  <div className="flex flex-wrap gap-1">
                    {contextIds.map((contextId) => (
                      <Button
                        key={contextId}
                        type="button"
                        variant={
                          contextId === selectedContextId
                            ? "secondary"
                            : "outline"
                        }
                        size="xs"
                        className="max-w-40 rounded-4xl px-1.5"
                        onClick={() => {
                          const context = contexts[contextId];
                          if (!context) {
                            return;
                          }

                          store
                            .getState()
                            .actions.selectContextSnapshot(
                              contextId,
                              context.snapshots.length - 1,
                            );
                        }}
                      >
                        <span className="truncate">{contextId}</span>
                        <Badge
                          variant={
                            contextId === selectedContextId
                              ? "default"
                              : "secondary"
                          }
                          className="h-4 px-1 text-[10px]"
                        >
                          {contexts[contextId]?.snapshots.length ?? 0}
                        </Badge>
                      </Button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
      </SidebarHeader>
      <SidebarContent className="overflow-hidden">
        <SidebarGroup className="min-h-0 flex-1">
          <SidebarGroupLabel>Snapshot</SidebarGroupLabel>
          <SidebarGroupContent className="flex min-h-0 flex-1 flex-col">
            {snapshot ? (
              previousSnapshot && contextView === "diff" ? (
                <ContextDiff
                  previous={previousSnapshot.data}
                  current={snapshot.data}
                />
              ) : (
                <JsonBlock value={snapshot.data} className="min-h-0 flex-1" />
              )
            ) : (
              <p className="text-muted-foreground text-sm">
                Waiting for context data.
              </p>
            )}
            {contextIds.length > 0 ? (
              <div className="border-border bg-muted/30 mt-2 grid grid-cols-[2rem_minmax(0,1fr)_2rem] items-center rounded-xl border p-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={!selectedContextId || !canSelectPreviousSnapshot}
                  aria-label="Show previous context snapshot"
                  onClick={() => {
                    if (!selectedContextId) {
                      return;
                    }

                    store
                      .getState()
                      .actions.selectContextSnapshot(
                        selectedContextId,
                        selectedSnapshotIndex - 1,
                      );
                  }}
                >
                  <ChevronLeft />
                </Button>
                <div className="min-w-0 text-center">
                  <div className="text-sm font-medium tabular-nums">
                    {snapshot
                      ? `${selectedSnapshotIndex + 1}/${snapshotCount}`
                      : "0/0"}
                  </div>
                  <div className="text-muted-foreground truncate font-mono text-[11px]">
                    {snapshot ? `seq #${snapshot.seq}` : "No snapshot selected"}
                  </div>
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  disabled={!selectedContextId || !canSelectNextSnapshot}
                  aria-label="Show next context snapshot"
                  onClick={() => {
                    if (!selectedContextId) {
                      return;
                    }

                    store
                      .getState()
                      .actions.selectContextSnapshot(
                        selectedContextId,
                        selectedSnapshotIndex + 1,
                      );
                  }}
                >
                  <ChevronRight />
                </Button>
              </div>
            ) : null}
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

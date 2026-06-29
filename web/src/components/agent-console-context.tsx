"use client";

import { useState } from "react";

import { FileJson, GitCompareArrows, Maximize2, Minimize2 } from "lucide-react";

import { useAgentConsoleStore } from "@/components/agent-console-store-provider";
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

  return (
    <Sidebar side="right" collapsible="offcanvas">
      <SidebarHeader>
        <div className="flex items-center justify-between gap-2 px-2 py-1">
          <h2 className="text-sm font-medium">Context</h2>
          <div className="flex min-w-0 items-center gap-1.5">
            <Badge variant="secondary">{selectedContextId ?? "No snapshot"}</Badge>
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
                        setContextView(contextView === "json" ? "diff" : "json")
                      }
                    >
                      {contextView === "json" ? <GitCompareArrows /> : <FileJson />}
                    </Button>
                  }
                />
                <TooltipContent>
                  {contextView === "json" ? "Show context diff" : "Show raw JSON"}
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
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}

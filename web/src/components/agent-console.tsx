"use client";

import { useState } from "react";
import type { CSSProperties } from "react";

import { useAgentConsoleStore } from "@/components/agent-console-store-provider";
import {
  AgentConsoleTransport,
  WEBSOCKET_URL,
} from "@/components/agent-console-transport";
import { Badge } from "@/components/ui/badge";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";

import { AgentConsoleChat } from "@/components/agent-console-chat";
import { AgentConsoleContextSidebar } from "@/components/agent-console-context";
import { AgentConsoleTimelineSidebar } from "@/components/agent-console-timeline";

export function AgentConsole() {
  const [isContextExpanded, setIsContextExpanded] = useState(false);

  return (
    <AgentConsoleTransport>
      <SidebarProvider
        defaultOpen
        style={
          {
            "--sidebar-width": isContextExpanded ? "80rem" : "30rem",
          } as CSSProperties
        }
      >
        <AgentConsoleTimelineSidebar />
        <SidebarInset className="bg-background text-foreground h-screen min-h-0 overflow-hidden">
          <div className="mx-auto flex h-screen min-h-0 w-full max-w-[1500px] flex-col">
            <header className="flex h-12 shrink-0 items-center justify-between gap-4 border-b px-3">
              <div className="flex min-w-0 items-center gap-3">
                <SidebarTrigger />
                <h1 className="shrink-0 text-base leading-none font-semibold tracking-normal">
                  Agent Console
                </h1>
                <ConnectionSummary />
              </div>
              <SequenceSummary />
            </header>

            <section className="flex min-h-0 flex-1 flex-col overflow-hidden">
              <AgentConsoleChat />
            </section>
          </div>
        </SidebarInset>
        <AgentConsoleContextSidebar
          isExpanded={isContextExpanded}
          onExpandedChange={setIsContextExpanded}
        />
      </SidebarProvider>
    </AgentConsoleTransport>
  );
}

function ConnectionSummary() {
  const status = useAgentConsoleStore((state) => state.connection.status);
  const message = useAgentConsoleStore((state) => state.connection.message);

  return (
    <p className="text-muted-foreground flex min-w-0 items-center gap-2 text-sm">
      <Badge variant={status === "connected" ? "default" : "secondary"}>
        {status}
      </Badge>
      <span className="truncate">{message ?? WEBSOCKET_URL}</span>
    </p>
  );
}

function SequenceSummary() {
  const lastCommittedSeq = useAgentConsoleStore(
    (state) => state.sequencing.lastCommittedSeq,
  );
  const pendingCount = useAgentConsoleStore(
    (state) => state.sequencing.pendingBySeq.size,
  );

  return (
    <div className="flex shrink-0 items-center gap-4 text-sm">
      <Metric label="Committed" value={lastCommittedSeq.toString()} />
      <Metric label="Pending" value={pendingCount.toString()} />
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline gap-1.5">
      <span className="text-muted-foreground text-xs tracking-normal uppercase">
        {label}
      </span>
      <span className="font-mono text-sm leading-none">{value}</span>
    </div>
  );
}

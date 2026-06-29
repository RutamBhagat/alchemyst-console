"use client";

import { useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import {
  FileJson,
  GitCompareArrows,
  Maximize2,
  Minimize2,
  SendHorizontal,
} from "lucide-react";
import { useVirtualizer } from "@tanstack/react-virtual";
import JsonView from "@uiw/react-json-view";
import { VirtualDiffViewer } from "virtual-react-json-diff";

import {
  useAgentConsoleStore,
  useAgentConsoleStoreApi,
} from "@/components/agent-console-store-provider";
import {
  AgentConsoleTransport,
  useTransportSend,
  WEBSOCKET_URL,
} from "@/components/agent-console-transport";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { cn } from "@/lib/utils";
import type { StreamBlock, TimelineRow } from "@/lib/agent-console-store";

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
        <TimelineSidebar />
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
              <ChatStream />
              <Composer />
            </section>
          </div>
        </SidebarInset>
        <ContextSidebar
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

function ChatStream() {
  const transcript = useAgentConsoleStore((state) => state.transcript);

  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="px-3 py-3">
        {transcript.length === 0 ? (
          <div className="text-muted-foreground flex min-h-[420px] items-center justify-center text-center text-sm">
            <p>Send a message to start the protocol trace.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {transcript.map((entry) =>
              entry.kind === "user" ? (
                <UserBubble key={entry.id} content={entry.content} />
              ) : (
                <AssistantStream key={entry.id} streamId={entry.streamId} />
              ),
            )}
          </div>
        )}
      </div>
    </ScrollArea>
  );
}

function UserBubble({ content }: { content: string }) {
  return (
    <div className="bg-primary text-primary-foreground ml-auto w-fit max-w-[min(760px,80%)] px-4 py-2.5">
      <p className="text-sm leading-6 whitespace-pre-wrap">{content}</p>
    </div>
  );
}

function AssistantStream({ streamId }: { streamId: string }) {
  const stream = useAgentConsoleStore((state) => state.streams[streamId]);

  if (!stream) {
    return null;
  }

  return (
    <div className="w-full border-t pt-4 first:border-t-0 first:pt-0">
      <div className="text-muted-foreground mb-2 flex items-center justify-between gap-3 px-1 text-xs tracking-normal uppercase">
        <span className="font-mono">{stream.id}</span>
        <Badge variant="outline">{stream.status.replace("_", " ")}</Badge>
      </div>
      <div className="space-y-3">
        {stream.blocks.map((block) => (
          <StreamBlockView key={block.id} block={block} />
        ))}
      </div>
    </div>
  );
}

function StreamBlockView({ block }: { block: StreamBlock }) {
  if (block.kind === "text") {
    return (
      <p
        className="text-sm leading-6 whitespace-pre-wrap"
        data-stream-block-id={block.id}
      >
        {block.text}
      </p>
    );
  }

  return <ToolCallView callId={block.callId} blockId={block.id} />;
}

function ToolCallView({
  callId,
  blockId,
}: {
  callId: string;
  blockId: string;
}) {
  const toolCall = useAgentConsoleStore((state) => state.toolCalls[callId]);

  if (!toolCall) {
    return null;
  }

  return (
    <div
      className="border-border bg-muted/25 overflow-hidden border"
      data-stream-block-id={blockId}
    >
      <div className="border-border/70 flex flex-wrap items-center justify-between gap-2 border-b px-3 py-2">
        <h3 className="font-mono text-sm font-semibold">{toolCall.toolName}</h3>
        <Badge variant={toolCall.status === "result" ? "default" : "outline"}>
          {toolCall.status} / ack {toolCall.ack}
        </Badge>
      </div>
      <Accordion defaultValue={["payload"]}>
        <AccordionItem value="payload" className="border-b-0">
          <AccordionTrigger className="px-3 py-2 text-xs font-semibold tracking-normal uppercase hover:no-underline">
            Payload
          </AccordionTrigger>
          <AccordionContent className="space-y-3 px-3 pb-3">
            <div>
              <div className="text-muted-foreground mb-1 text-xs font-semibold tracking-normal uppercase">
                Arguments
              </div>
              <JsonBlock value={toolCall.args} />
            </div>
            {toolCall.result ? (
              <div>
                <div className="text-muted-foreground mb-1 text-xs font-semibold tracking-normal uppercase">
                  Result
                </div>
                <JsonBlock value={toolCall.result} />
              </div>
            ) : null}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
    </div>
  );
}

function Composer() {
  const draft = useAgentConsoleStore((state) => state.composer.draft);
  const sendStatus = useAgentConsoleStore((state) => state.composer.sendStatus);
  const connectionStatus = useAgentConsoleStore(
    (state) => state.connection.status,
  );
  const store = useAgentConsoleStoreApi();
  const sendMessage = useTransportSend();
  const canSend = connectionStatus === "connected" && sendStatus !== "sending";

  return (
    <form
      className="bg-background/95 shrink-0 border-t p-2 backdrop-blur"
      onSubmit={(event) => {
        event.preventDefault();
        if (!canSend) {
          return;
        }

        const intents = store.getState().actions.startUserMessage(draft);
        for (const intent of intents) {
          if (intent.type === "SEND") {
            sendMessage(intent.message);
          }
        }
      }}
    >
      <div className="flex gap-2">
        <Textarea
          className="bg-muted/40 border-border/80 min-h-11 flex-1 resize-none py-2.5"
          value={draft}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (canSend) {
                event.currentTarget.form?.requestSubmit();
              }
            }
          }}
          onChange={(event) =>
            store.getState().actions.setDraft(event.currentTarget.value)
          }
          placeholder="Ask the agent to summarize, analyze, search, or inspect schema..."
        />
        <Tooltip>
          <TooltipTrigger
            render={
              <Button
                className="h-11 w-24 self-start"
                disabled={!canSend}
                type="submit"
              >
                <SendHorizontal data-icon="inline-start" />
                Send
              </Button>
            }
          />
          <TooltipContent>Send message to the agent</TooltipContent>
        </Tooltip>
      </div>
    </form>
  );
}

function TimelineSidebar() {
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
        <PanelHeader
          title="Trace Timeline"
          detail={`${rowOrder.length} rows`}
        />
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

function ContextSidebar({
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
        <PanelHeader
          title="Context"
          detail={selectedContextId ?? "No snapshot"}
          action={
            <>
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
                  {isExpanded
                    ? "Restore context panel"
                    : "Expand context panel"}
                </TooltipContent>
              </Tooltip>
            </>
          }
        />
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

function PanelHeader({
  title,
  detail,
  action,
}: {
  title: string;
  detail: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 px-2 py-1">
      <h2 className="text-sm font-medium">{title}</h2>
      <div className="flex min-w-0 items-center gap-1.5">
        <Badge variant="secondary">{detail}</Badge>
        {action}
      </div>
    </div>
  );
}

function JsonBlock({
  value,
  className = "max-h-52",
}: {
  value: unknown;
  className?: string;
}) {
  if (!isJsonObject(value)) {
    return (
      <ScrollArea className={cn("bg-background border", className)}>
        <pre className="text-foreground p-3 font-mono text-xs leading-5">
          {String(value)}
        </pre>
      </ScrollArea>
    );
  }

  return (
    <ScrollArea className={cn("bg-background border", className)}>
      <JsonView
        value={value}
        collapsed={1}
        displayDataTypes={false}
        shortenTextAfterLength={80}
        className="p-3 font-mono text-xs"
        style={jsonViewTheme}
      />
    </ScrollArea>
  );
}

function ContextDiff({
  previous,
  current,
}: {
  previous: Record<string, unknown>;
  current: Record<string, unknown>;
}) {
  return (
    <div className="bg-background overflow-hidden border">
      <div className="border-b px-3 py-2">
        <h3 className="text-xs font-semibold tracking-normal uppercase">
          Diff
        </h3>
      </div>
      <VirtualDiffViewer
        oldValue={previous}
        newValue={current}
        height={1080}
        leftTitle="Previous"
        rightTitle="Current"
        hideSearch
        overScanCount={8}
        className="text-xs"
      />
    </div>
  );
}

const jsonViewTheme = {
  "--w-rjv-font-family": "var(--font-mono), ui-monospace, monospace",
  "--w-rjv-font-size": "12px",
  "--w-rjv-background-color": "transparent",
} as CSSProperties;

function isJsonObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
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

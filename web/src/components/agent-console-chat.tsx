"use client";

import { SendHorizontal } from "lucide-react";

import { JsonBlock } from "@/components/agent-console-json";
import {
  useAgentConsoleStore,
  useAgentConsoleStoreApi,
} from "@/components/agent-console-store-provider";
import { useTransportSend } from "@/components/agent-console-transport";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Textarea } from "@/components/ui/textarea";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import type { StreamBlock } from "@/lib/agent-console-store";

export function AgentConsoleChat() {
  return (
    <>
      <ChatStream />
      <Composer />
    </>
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

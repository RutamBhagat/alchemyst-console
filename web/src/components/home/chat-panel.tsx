"use client";

import * as React from "react";
import { SendIcon, SparklesIcon } from "lucide-react";

import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
import { ToolCallCard } from "@/components/home/tool-call-card";
import { Message, MessageContent } from "@/components/ui/message";
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from "@/components/ui/message-scroller";
import { Textarea } from "@/components/ui/textarea";
import { useAgentWorker } from "@/hooks/use-agent-worker";
import type { ServerMessage } from "@/lib/protocol";
import { useChatThreadStore } from "@/store/chat-thread-store";
import type { AgentSection } from "@/store/chat-thread-types";

type ChatPanelProps = {
  sidebarsOpen: boolean;
  onToggleSidebars: () => void;
};

export function ChatPanel({ sidebarsOpen, onToggleSidebars }: ChatPanelProps) {
  const [draft, setDraft] = React.useState("");
  const thread = useChatThreadStore((state) => state.thread);
  const startThread = useChatThreadStore((state) => state.startThread);
  const resetThread = useChatThreadStore((state) => state.resetThread);
  const appendAgentText = useChatThreadStore((state) => state.appendAgentText);
  const addToolCall = useChatThreadStore((state) => state.addToolCall);
  const setToolResult = useChatThreadStore((state) => state.setToolResult);
  const { sendMessage } = useAgentWorker({
    onServerMessage: handleServerMessage,
  });

  function handleServerMessage(message: ServerMessage) {
    if (message.type === "TOKEN") {
      appendAgentText({ text: message.text });
    }

    if (message.type === "TOOL_CALL") {
      addToolCall({
        callId: message.call_id,
        name: message.tool_name,
        args: message.args,
      });
    }

    if (message.type === "TOOL_RESULT") {
      setToolResult({
        callId: message.call_id,
        result: message.result,
      });
    }
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const content = draft.trim();

    if (!content) {
      return;
    }

    startThread({ userText: content });
    setDraft("");
    sendMessage({
      type: "USER_MESSAGE",
      content,
    });
  }

  function handleDraftKeyDown(event: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) {
      return;
    }

    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  function renderThreadSection(input: {
    section: AgentSection;
    index: number;
  }) {
    const { section, index } = input;

    return (
      <MessageScrollerItem key={`${section.type}-${index}`}>
        <Message align="start">
          <MessageContent>
            {section.type === "text" ? (
              <Bubble align="start" variant="outline" className="max-w-3xl">
                <BubbleContent className="bg-white">
                  {section.text}
                </BubbleContent>
              </Bubble>
            ) : (
              <ToolCallCard section={section} />
            )}
          </MessageContent>
        </Message>
      </MessageScrollerItem>
    );
  }

  return (
    <main className="flex h-dvh flex-col">
      <div className="flex items-center justify-between border-b border-[#d7d3c7] bg-[#fffffb] px-4 py-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            aria-label="Toggle sidebars"
            aria-expanded={sidebarsOpen}
            onClick={onToggleSidebars}
            className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-[#252525] text-white transition-colors hover:bg-[#3a3a3a] focus-visible:ring-3 focus-visible:ring-[#d18b16]/40 focus-visible:outline-none"
          >
            <SparklesIcon className="size-4" />
          </button>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">Alchemyst Agent</p>
            <p className="truncate text-xs text-[#777a73]">
              Thread store, tools, streamed output
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={resetThread}>
          New chat
        </Button>
      </div>

      <MessageScrollerProvider>
        <MessageScroller className="flex-1 bg-[#fffffb]">
          <MessageScrollerViewport>
            <MessageScrollerContent className="mx-auto w-full max-w-5xl gap-8 px-4 py-5 sm:px-6">
              {thread ? (
                <>
                  <MessageScrollerItem>
                    <Message align="end">
                      <MessageContent>
                        <Bubble
                          align="end"
                          variant="default"
                          className="max-w-2xl"
                        >
                          <BubbleContent className="bg-[#252525] text-white">
                            {thread.userText}
                          </BubbleContent>
                        </Bubble>
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                  {thread.sections.map((section, index) =>
                    renderThreadSection({ section, index }),
                  )}
                </>
              ) : null}
            </MessageScrollerContent>
          </MessageScrollerViewport>
          <MessageScrollerButton />
        </MessageScroller>
      </MessageScrollerProvider>

      <form
        className="border-t border-[#d7d3c7] bg-[#f7f7f4] p-3"
        onSubmit={handleSubmit}
      >
        <div className="mx-auto flex w-full max-w-5xl items-end gap-2 bg-white p-2 ring-1 ring-[#d7d3c7] focus-within:ring-[#d18b16]">
          <Textarea
            aria-label="Message"
            placeholder="Message the agent..."
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={handleDraftKeyDown}
            className="max-h-40 min-h-11 resize-none border-0 px-2 py-2.5 shadow-none focus-visible:ring-0"
          />
          <Button
            type="submit"
            size="icon-lg"
            aria-label="Send message"
            className="h-11 w-11"
          >
            <SendIcon />
          </Button>
        </div>
      </form>
    </main>
  );
}

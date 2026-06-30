"use client";

import * as React from "react";
import { FileTextIcon, SendIcon, SparklesIcon } from "lucide-react";

import {
  Attachment,
  AttachmentContent,
  AttachmentDescription,
  AttachmentGroup,
  AttachmentMedia,
  AttachmentTitle,
} from "@/components/ui/attachment";
import { Bubble, BubbleContent } from "@/components/ui/bubble";
import { Button } from "@/components/ui/button";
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
import type { ClientMessage, ServerMessage } from "@/lib/protocol";
import { cn } from "@/lib/utils";

type UserChatMessage = Extract<ClientMessage, { type: "USER_MESSAGE" }> & {
  id: string;
};
type TokenChatMessage = Extract<ServerMessage, { type: "TOKEN" }>;
type ChatMessage = UserChatMessage | TokenChatMessage;

const initialMessages: ChatMessage[] = [
  {
    type: "TOKEN",
    seq: 1,
    stream_id: "initial-welcome",
    text: "Ready when you are. Send a question, paste logs, or attach a brief and I will keep the answer focused.",
  },
  {
    id: "user-brief",
    type: "USER_MESSAGE",
    content:
      "Draft a concise plan for testing the streaming agent UI before we wire it to the backend.",
  },
  {
    type: "TOKEN",
    seq: 2,
    stream_id: "initial-plan",
    text: "Start with scroll anchoring, loading markers, attachment states, and keyboard send behavior. Then verify the same path on a narrow viewport.",
  },
];

type ChatPanelProps = {
  sidebarsOpen: boolean;
  onToggleSidebars: () => void;
};

export function ChatPanel({ sidebarsOpen, onToggleSidebars }: ChatPanelProps) {
  const [messages, setMessages] = React.useState(initialMessages);
  const [draft, setDraft] = React.useState("");
  const { sendMessage } = useAgentWorker({
    onServerMessage: handleServerMessage,
  });

  function handleServerMessage(message: ServerMessage) {
    if (message.type !== "TOKEN") {
      return;
    }

    setMessages((currentMessages) => {
      const lastMessage = currentMessages.at(-1);

      if (
        lastMessage?.type === "TOKEN" &&
        lastMessage.stream_id === message.stream_id
      ) {
        return currentMessages.map((currentMessage) => {
          if (
            currentMessage.type !== "TOKEN" ||
            currentMessage.stream_id !== lastMessage.stream_id
          ) {
            return currentMessage;
          }

          return {
            ...currentMessage,
            text: `${currentMessage.text}${message.text}`,
          };
        });
      }

      return [...currentMessages, message];
    });
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const content = draft.trim();

    if (!content) {
      return;
    }

    setMessages((currentMessages) => [
      ...currentMessages,
      {
        id: `user-${Date.now()}`,
        type: "USER_MESSAGE",
        content,
      },
    ]);
    setDraft("");
    sendMessage({
      type: "USER_MESSAGE",
      content,
    });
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
              Messages, bubbles, attachments, markers
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm">
          New chat
        </Button>
      </div>

      <MessageScrollerProvider>
        <MessageScroller className="flex-1 bg-[#fffffb]">
          <MessageScrollerViewport>
            <MessageScrollerContent className="mx-auto w-full max-w-5xl gap-8 px-4 py-5 sm:px-6">
              {messages.map((message) => {
                const isUser = message.type === "USER_MESSAGE";
                const messageKey = isUser ? message.id : message.stream_id;
                const text = isUser ? message.content : message.text;

                return (
                  <MessageScrollerItem key={messageKey}>
                    <Message align={isUser ? "end" : "start"}>
                      <MessageContent>
                        <Bubble
                          align={isUser ? "end" : "start"}
                          variant={isUser ? "default" : "outline"}
                          className={cn(isUser ? "max-w-2xl" : "max-w-3xl")}
                        >
                          <BubbleContent
                            className={cn(
                              isUser ? "bg-[#252525] text-white" : "bg-white",
                            )}
                          >
                            {text}
                          </BubbleContent>
                        </Bubble>
                        {!isUser ? (
                          <AttachmentGroup className="max-w-3xl">
                            <Attachment size="sm">
                              <AttachmentMedia>
                                <FileTextIcon />
                              </AttachmentMedia>
                              <AttachmentContent>
                                <AttachmentTitle>
                                  ui-test-plan.md
                                </AttachmentTitle>
                                <AttachmentDescription>
                                  Suggested checklist
                                </AttachmentDescription>
                              </AttachmentContent>
                            </Attachment>
                          </AttachmentGroup>
                        ) : null}
                      </MessageContent>
                    </Message>
                  </MessageScrollerItem>
                );
              })}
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

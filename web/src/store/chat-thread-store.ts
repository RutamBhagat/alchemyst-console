import { create } from "zustand";

import type { ChatThreadState, ToolPayload } from "./chat-thread-types";

type ChatThreadStore = {
  thread: ChatThreadState | null;
  startThread: (input: { userText: string }) => void;
  resetThread: () => void;
  appendAgentText: (input: { text: string }) => void;
  addToolCall: (input: {
    callId: string;
    name: string;
    args: ToolPayload;
  }) => void;
  setToolResult: (input: { callId: string; result: ToolPayload }) => void;
};

export const useChatThreadStore = create<ChatThreadStore>()((set) => ({
  thread: null,

  startThread: ({ userText }) => {
    set((state) => ({
      thread: {
        sections: [
          ...(state.thread?.sections ?? []),
          { type: "user", text: userText },
        ],
      },
    }));
  },

  resetThread: () => {
    set({ thread: null });
  },

  appendAgentText: ({ text }) => {
    set((state) => {
      const thread = state.thread!;
      const sections = [...thread.sections];
      const lastSection = sections.at(-1);

      if (lastSection?.type === "text") {
        sections[sections.length - 1] = {
          ...lastSection,
          text: lastSection.text + text,
        };
      } else {
        sections.push({ type: "text", text });
      }

      return { thread: { ...thread, sections } };
    });
  },

  addToolCall: ({ callId, name, args }) => {
    set((state) => ({
      thread: {
        ...state.thread!,
        sections: [
          ...state.thread!.sections,
          { type: "tool", callId, name, args },
        ],
      },
    }));
  },

  setToolResult: ({ callId, result }) => {
    set((state) => ({
      thread: {
        ...state.thread!,
        sections: state.thread!.sections.map((section) =>
          section.type === "tool" && section.callId === callId
            ? { ...section, result }
            : section,
        ),
      },
    }));
  },
}));

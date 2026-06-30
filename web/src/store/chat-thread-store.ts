import { create } from "zustand";

import type { ChatThread, ToolValue } from "./chat-thread-types";

type ChatThreadStore = {
  thread: ChatThread | null;
  startThread: (input: { userText: string }) => void;
  resetThread: () => void;
  appendAgentText: (input: { text: string }) => void;
  addToolCall: (input: {
    callId: string;
    name: string;
    args: ToolValue;
  }) => void;
  setToolResult: (input: { callId: string; result: ToolValue }) => void;
};

export const useChatThreadStore = create<ChatThreadStore>()((set) => ({
  thread: null,

  startThread: ({ userText }) => {
    set({ thread: { userText, sections: [] } });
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

export type ToolValue = Record<string, unknown>;

export type AgentSection =
  | { type: "text"; text: string }
  | {
      type: "tool";
      callId: string;
      name: string;
      args: ToolValue;
      result?: ToolValue;
    };

export type ChatThread = {
  userText: string;
  sections: AgentSection[];
};

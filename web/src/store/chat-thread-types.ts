export type ToolPayload = Record<string, unknown>;

export type ChatSection =
  | { type: "user"; text: string }
  | { type: "text"; text: string }
  | {
      type: "tool";
      callId: string;
      name: string;
      args: ToolPayload;
      result?: ToolPayload;
    };

export type ChatThreadState = {
  sections: ChatSection[];
};

import { describe, expect, it } from "vitest";

import { createAgentConsoleStore } from "./agent-console-store";
import type { ServerMessage } from "./protocol";

describe("agent console protocol store", () => {
  it("applies buffered server messages only after the sequence gap is filled", () => {
    const store = createAgentConsoleStore();
    const actions = store.getState().actions;

    actions.ingestServerMessage(token(2, "b"));

    expect(store.getState().sequencing.lastCommittedSeq).toBe(0);
    expect(store.getState().sequencing.pendingBySeq.size).toBe(1);
    expect(store.getState().streamOrder).toEqual([]);

    actions.ingestServerMessage(token(1, "a"));

    expect(store.getState().sequencing.lastCommittedSeq).toBe(2);
    expect(store.getState().sequencing.pendingBySeq.size).toBe(0);
    expect(store.getState().streams.s1?.blocks).toEqual([
      {
        kind: "text",
        id: "text-s1-1",
        streamId: "s1",
        startSeq: 1,
        endSeq: 2,
        text: "ab",
        tokenCount: 2,
      },
    ]);
  });

  it("ignores duplicate sequence numbers after they are committed", () => {
    const store = createAgentConsoleStore();
    const actions = store.getState().actions;

    actions.ingestServerMessage(token(1, "a"));
    actions.ingestServerMessage(token(1, "duplicate"));

    expect(store.getState().sequencing.lastCommittedSeq).toBe(1);
    expect(store.getState().streams.s1?.blocks).toEqual([
      {
        kind: "text",
        id: "text-s1-1",
        streamId: "s1",
        startSeq: 1,
        endSeq: 1,
        text: "a",
        tokenCount: 1,
      },
    ]);
  });

  it("returns PONG and RESUME intents immediately when PING exposes a sequence gap", () => {
    const store = createAgentConsoleStore();
    const actions = store.getState().actions;

    const intents = actions.ingestServerMessage({
      type: "PING",
      seq: 2,
      challenge: "",
    });

    expect(intents).toEqual([
      { type: "SEND", message: { type: "PONG", echo: "" } },
      { type: "SEND", message: { type: "RESUME", last_seq: 0 } },
    ]);
    expect(store.getState().sequencing.lastCommittedSeq).toBe(0);
    expect(store.getState().timeline.rowOrder).toEqual([]);

    expect(
      actions.ingestServerMessage({
        type: "PING",
        seq: 2,
        challenge: "",
      }),
    ).toEqual([]);

    actions.ingestServerMessage(token(1, "a"));

    expect(store.getState().sequencing.lastCommittedSeq).toBe(2);
    expect(store.getState().timeline.rowOrder).toEqual([
      "connection-tokens-s1-1",
      "connection-ping-2",
      "connection-pong-2",
    ]);
  });

  it("resets sequence progress for each new user turn", () => {
    const store = createAgentConsoleStore();
    const actions = store.getState().actions;

    actions.ingestServerMessage(token(1, "a"));
    expect(store.getState().sequencing.lastCommittedSeq).toBe(1);

    const intents = actions.startUserMessage("next turn");

    expect(intents).toEqual([
      { type: "SEND", message: { type: "USER_MESSAGE", content: "next turn" } },
    ]);
    expect(store.getState().sequencing.lastCommittedSeq).toBe(0);
    expect(store.getState().sequencing.nextExpectedSeq).toBe(1);
    expect(store.getState().sequencing.receivedSeqs.size).toBe(0);
    expect(store.getState().sequencing.pendingBySeq.size).toBe(0);
  });
});

function token(seq: number, text: string): ServerMessage {
  return {
    type: "TOKEN",
    seq,
    text,
    stream_id: "s1",
  };
}

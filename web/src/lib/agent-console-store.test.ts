import { describe, expect, it } from "vitest";

import {
  createAgentConsoleStore,
  type AgentConsoleState,
} from "./agent-console-store";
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

    actions.startUserMessage("hello");
    const turnId = store.getState().activeTurnId;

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
      `${turnId}-tokens-s1-1`,
      `${turnId}-ping-2`,
      `${turnId}-pong-2`,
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

  it("retries the last user message after two resume attempts without progress", () => {
    const store = createAgentConsoleStore();
    const actions: AgentConsoleState["actions"] = store.getState().actions;

    actions.startUserMessage("write a long detailed document");
    actions.ingestServerMessage(token(1, "partial"));

    expect(actions.resumeOrRetryCurrentTurn()).toEqual([
      { type: "SEND", message: { type: "RESUME", last_seq: 1 } },
    ]);
    expect(actions.resumeOrRetryCurrentTurn()).toEqual([
      { type: "SEND", message: { type: "RESUME", last_seq: 1 } },
    ]);

    const intents = actions.ingestServerMessage({
      type: "PING",
      seq: 3,
      challenge: "retry",
    });

    expect(intents).toEqual([
      { type: "SEND", message: { type: "PONG", echo: "retry" } },
      {
        type: "SEND",
        message: {
          type: "USER_MESSAGE",
          content: "write a long detailed document",
        },
      },
    ]);
    expect(store.getState().transcript).toHaveLength(1);
    expect(store.getState().transcript[0]).toMatchObject({
      kind: "user",
      content: "write a long detailed document",
    });
    expect(store.getState().streamOrder).toEqual([]);
    expect(store.getState().sequencing.lastCommittedSeq).toBe(0);
    expect(store.getState().sequencing.nextExpectedSeq).toBe(1);
  });

  it("does not retry the last user message after the stream has ended", () => {
    const store = createAgentConsoleStore();
    const actions: AgentConsoleState["actions"] = store.getState().actions;

    actions.startUserMessage("hello");
    actions.ingestServerMessage(token(1, "done"));
    actions.ingestServerMessage({
      type: "STREAM_END",
      seq: 2,
      stream_id: "s1",
    });

    expect(actions.resumeOrRetryCurrentTurn()).toEqual([]);
    expect(actions.resumeOrRetryCurrentTurn()).toEqual([]);
    expect(actions.resumeOrRetryCurrentTurn()).toEqual([]);
    expect(store.getState().transcript).toHaveLength(2);
    expect(store.getState().streams.s1?.status).toBe("ended");
  });

  it("does not count heartbeat commits as stream recovery progress", () => {
    const store = createAgentConsoleStore();
    const actions: AgentConsoleState["actions"] = store.getState().actions;

    actions.startUserMessage("write a long detailed document");
    actions.ingestServerMessage(token(1, "partial"));
    actions.resumeOrRetryCurrentTurn();
    actions.resumeOrRetryCurrentTurn();

    const intents = actions.ingestServerMessage({
      type: "PING",
      seq: 2,
      challenge: "stalled",
    });

    expect(intents).toEqual([
      { type: "SEND", message: { type: "PONG", echo: "stalled" } },
      {
        type: "SEND",
        message: {
          type: "USER_MESSAGE",
          content: "write a long detailed document",
        },
      },
    ]);
    expect(store.getState().sequencing.lastCommittedSeq).toBe(0);
    expect(store.getState().streamOrder).toEqual([]);
  });

  it("selects context snapshots by index and sequence number", () => {
    const store = createAgentConsoleStore();
    const actions: AgentConsoleState["actions"] = store.getState().actions;

    actions.ingestServerMessage(contextSnapshot(1, "ctx-a", { version: 1 }));
    actions.ingestServerMessage(contextSnapshot(2, "ctx-a", { version: 2 }));
    actions.ingestServerMessage(contextSnapshot(3, "ctx-b", { version: 1 }));

    expect(store.getState().context.selectedContextId).toBe("ctx-b");
    expect(store.getState().context.selectedSnapshotIndex).toBe(0);

    actions.selectContextSnapshot("ctx-a", 0);

    expect(store.getState().context.selectedContextId).toBe("ctx-a");
    expect(store.getState().context.selectedSnapshotIndex).toBe(0);

    actions.selectContextSnapshotBySeq("ctx-a", 2);

    expect(store.getState().context.selectedContextId).toBe("ctx-a");
    expect(store.getState().context.selectedSnapshotIndex).toBe(1);
  });

  it("ignores context snapshot selections that do not exist", () => {
    const store = createAgentConsoleStore();
    const actions: AgentConsoleState["actions"] = store.getState().actions;

    actions.ingestServerMessage(contextSnapshot(1, "ctx-a", { version: 1 }));
    actions.selectContextSnapshot("ctx-a", 4);
    actions.selectContextSnapshotBySeq("ctx-missing", 1);

    expect(store.getState().context.selectedContextId).toBe("ctx-a");
    expect(store.getState().context.selectedSnapshotIndex).toBe(0);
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

function contextSnapshot(
  seq: number,
  contextId: string,
  data: Record<string, unknown>,
): ServerMessage {
  return {
    type: "CONTEXT_SNAPSHOT",
    seq,
    context_id: contextId,
    data,
  };
}

# Protocol Store Design

The store should accept only parsed `ServerMessage` values. The existing protocol schemas are the trust boundary for raw WebSocket data. Once a message has crossed that boundary, internal code should treat it as a domain value and should not repeat shape validation in every consumer.

## Sequencing State

```ts
type SequencingState = {
  turnId: TurnId;
  nextExpectedSeq: number;
  receivedSeqs: Set<number>;
  appliedSeqs: Set<number>;
  lastAppliedSeq: number;
  committedSeqs: Set<number>;
  lastCommittedSeq: number;
  pendingBySeq: Map<number, ServerMessage>;
};
```

The sequencing invariant is:

> For the active server turn, the reducer applies only the next contiguous `seq`. Duplicate sequence numbers inside that turn are ignored. Future sequence numbers wait in `pendingBySeq` until the gap is filled.

Within a turn, this handles normal mode, out-of-order chaos delivery, duplicate replay, and reconnect recovery with the same path.

The provided server resets `seq` and `eventHistory` when it receives a new `USER_MESSAGE`. The client must mirror that boundary by replacing `SequencingState` for a new local `TurnId` when sending a new user message. Previous transcript rows can remain in chat and timeline history, but sequence identity cannot be global across turns.

Heartbeat response is the exception to ordered side effects. When the transport receives a parsed `PING`, it must send `PONG` immediately, before the message waits behind any sequence gap. The same `PING` still enters `ingestServerMessage` so the timeline and render state remain ordered.

```ts
function handleParsedServerMessage(message: ServerMessage) {
  if (message.type === "PING") {
    sendClientMessage({ type: "PONG", echo: message.challenge });
    recordImmediateClientEvent({ type: "PONG", echo: message.challenge });
  }

  executeIntents(ingestServerMessage(message));
}
```

```ts
function ingestServerMessage(message: ServerMessage): SideEffectIntent[] {
  const intents: SideEffectIntent[] = [];

  set((state) => {
    const sequencing = state.sequencing;
    const receivedSeqs = new Set(sequencing.receivedSeqs);

    if (receivedSeqs.has(message.seq)) {
      return state;
    }

    const pendingBySeq = new Map(sequencing.pendingBySeq);
    const appliedSeqs = new Set(sequencing.appliedSeqs);
    const committedSeqs = new Set(sequencing.committedSeqs);

    receivedSeqs.add(message.seq);
    pendingBySeq.set(message.seq, message);

    let nextExpectedSeq = sequencing.nextExpectedSeq;
    let lastAppliedSeq = sequencing.lastAppliedSeq;
    let lastCommittedSeq = sequencing.lastCommittedSeq;
    let nextState: AgentConsoleState = {
      ...state,
      sequencing: {
        ...sequencing,
        receivedSeqs,
        pendingBySeq,
        appliedSeqs,
        committedSeqs,
      },
    };

    while (pendingBySeq.has(nextExpectedSeq)) {
      const next = pendingBySeq.get(nextExpectedSeq)!;

      pendingBySeq.delete(next.seq);
      appliedSeqs.add(next.seq);

      const applied = applyOrderedServerEvent(next, nextState);
      nextState = applied.state;
      intents.push(...applied.intents);

      committedSeqs.add(next.seq);
      while (committedSeqs.has(lastCommittedSeq + 1)) {
        lastCommittedSeq += 1;
      }

      lastAppliedSeq = next.seq;
      nextExpectedSeq += 1;

      nextState = {
        ...nextState,
        sequencing: {
          ...nextState.sequencing,
          receivedSeqs,
          pendingBySeq,
          appliedSeqs,
          committedSeqs,
          nextExpectedSeq,
          lastAppliedSeq,
          lastCommittedSeq,
        },
      };
    }

    return nextState;
  });

  return intents;
}
```

The example uses local `Set` and `Map` copies, then returns replacement state from `set`. Do not mutate the object returned by `get()` or nested collections from the current store state; Zustand subscribers are notified by published state updates, not by in-place nested mutation.

`lastAppliedSeq` is not the resume value by itself. The assignment requires the highest sequence number fully processed by the UI, but that must mean committed into the ordered render model, not physically visible in the DOM. Virtualized or filtered timeline rows may never mount, so protocol progress cannot depend on DOM nodes existing.

On reconnect, the transport sends:

```ts
{ type: "RESUME", last_seq: store.getState().sequencing.lastCommittedSeq }
```

That must be the first message on the new connection. It is valid only for the currently active server turn. Sending a new `USER_MESSAGE` starts a new turn and resets `lastCommittedSeq` to `0`.

## Side-Effect Intents

The reducer should not call the WebSocket directly. It should return explicit intents:

```ts
type SideEffectIntent =
  | { type: "SEND_TOOL_ACK"; callId: string }
  | { type: "SCHEDULE_RECONNECT" };
```

The transport executes those intents. `PONG` is intentionally not modeled as an ordered reducer intent, because waiting for missing lower sequence numbers can violate the server's heartbeat deadline.

## Applying Ordered Events

```ts
function applyOrderedServerEvent(
  message: ServerMessage,
  state: AgentConsoleState,
): { state: AgentConsoleState; intents: SideEffectIntent[] } {
  switch (message.type) {
    case "PING":
      return {
        state: appendTimelinePing(state, message),
        intents: [],
      };

    case "TOKEN":
      return appendTokenAndTimelineRow(state, message);

    case "TOOL_CALL":
      return {
        state: appendToolCardAndTimelineRow(state, message),
        intents: [{ type: "SEND_TOOL_ACK", callId: message.call_id }],
      };

    case "TOOL_RESULT":
      return {
        state: resolveToolCardAndAppendTimelineRow(state, message),
        intents: [],
      };

    case "CONTEXT_SNAPSHOT":
      return {
        state: appendContextSnapshotAndTimelineRow(state, message),
        intents: [],
      };

    case "STREAM_END":
      return {
        state: endStreamAndAppendTimelineRow(state, message),
        intents: [],
      };

    case "ERROR":
      return {
        state: appendProtocolError(state, message),
        intents: [],
      };
  }
}
```

Corrupt heartbeats with an empty challenge should not crash the client. The protocol says `PONG.echo` must mirror `PING.challenge`; for an empty challenge, the correct echo is the empty string.

## Chat Stream Representation

Do not store an assistant response as one mutable string with tool cards patched around it. Use stable blocks.

```ts
type StreamState = {
  id: string;
  status: "streaming" | "tool_pending" | "ended" | "error";
  blocks: StreamBlock[];
};

type StreamBlock =
  | {
      kind: "text";
      id: string;
      streamId: string;
      startSeq: number;
      endSeq: number;
      text: string;
      tokenCount: number;
    }
  | {
      kind: "tool";
      id: string;
      streamId: string;
      callId: string;
    };
```

Consecutive tokens for the same stream append to the current text block. A `TOOL_CALL` closes the current text block and appends a tool block. A `TOOL_RESULT` updates the tool call state. Later tokens continue after the tool block.

This makes layout stable because the text before a tool call is no longer being rewrapped around a newly inserted card.

## Tool Calls

```ts
type ToolCallState = {
  callId: string;
  streamId: string;
  callSeq: number;
  resultSeq: number | null;
  toolName: string;
  args: JsonObject;
  result: JsonObject | null;
  status: "waiting" | "result";
  ack: "pending" | "sent";
};
```

The store creates a waiting tool card on `TOOL_CALL` and updates it on `TOOL_RESULT`. If the connection drops after a call and before a result, the card remains visible because it is already part of the stream state. Replay later fills the result by `callId`.

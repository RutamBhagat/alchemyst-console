# DECISIONS

## Architectural Approach

The frontend should treat the WebSocket protocol as a distributed-systems boundary, not as a chat helper. Raw socket data is parsed once with the existing Zod schemas, then a Zustand-backed protocol reducer applies only ordered, deduplicated `ServerMessage` values to the UI state.

The primary invariant is:

> The rendered console is derived from the highest contiguous sequence of parsed protocol events for the active server turn, and reconnect recovery uses the highest contiguous sequence committed into that turn's render model.

This separates three states that are easy to confuse:

- Received by the socket.
- Applied by the protocol reducer.
- Committed into render state.

`RESUME.last_seq` uses the render-committed value for the active turn. This avoids tying protocol recovery to visible DOM nodes, which would be wrong for virtualized or filtered panels.

## State Machine

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> connecting: connect
  connecting --> connected: socket open
  connected --> streaming: USER_MESSAGE
  streaming --> tool_call_pending: TOOL_CALL rendered
  tool_call_pending --> streaming: TOOL_RESULT
  streaming --> connected: STREAM_END
  connected --> reconnecting: socket close/error
  streaming --> reconnecting: socket close/error
  tool_call_pending --> reconnecting: socket close/error
  reconnecting --> resuming: socket open
  resuming --> connected: RESUME sent
  reconnecting --> reconnecting: retry with backoff
  connected --> closed: user close
```

The connection state belongs to the transport controller. The stream/tool states belong to the Zustand store. Reconnect opens the socket, sends `RESUME` first, then allows normal message flow.

## Sequence Ordering And Deduplication

The store keeps a sequencing structure:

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

The provided server resets `seq` and replay history on every new `USER_MESSAGE`, so sequencing is scoped to the active server turn. When the client sends a new user message, it creates a new local `TurnId` and replaces the sequencing state. Older transcript blocks can remain visible, but `receivedSeqs`, `pendingBySeq`, and resume progress start again from zero.

Within a turn, incoming messages are ignored if their `seq` already exists in `receivedSeqs`. New messages are stored in `pendingBySeq`. The reducer drains only while `pendingBySeq` contains `nextExpectedSeq`.

The sequencing reducer publishes changes through Zustand `set` with replacement `Set`, `Map`, and render-state objects. It must not mutate nested collections read from `get()`, because those in-place changes do not notify subscribers.

This gives one path for normal mode, out-of-order chaos delivery, duplicate replay, and reconnect recovery within the current turn. There is no separate fallback path that tries to guess what the server meant.

## Rendering And Layout Stability

Assistant output is rendered as stable blocks:

- Text blocks hold consecutive tokens.
- Tool blocks hold tool call cards.
- Later token blocks resume after the tool card.

A `TOOL_CALL` closes the current text block and appends a tool block below it. The existing text node is not restructured around the card, so the in-progress response freezes at the exact token boundary without visible layout jumps.

Tool calls are keyed by `call_id`. If the socket drops after `TOOL_CALL` and before `TOOL_RESULT`, the waiting card remains in the stream. Replay later fills the result into the existing card instead of creating a duplicate.

## Reconnection Recovery

The transport owns reconnect timers with exponential backoff:

```text
500ms -> 1s -> 2s -> 4s -> 8s -> 10s cap
```

On a new socket open, the first client message is:

```json
{ "type": "RESUME", "last_seq": 0 }
```

The actual `last_seq` value comes from `sequencing.lastCommittedSeq`. This advances when an ordered event has updated the store's render model for chat, timeline, and context state. It does not wait for a corresponding DOM element to mount, because virtualized timeline rows and filtered rows may never be visible.

The chat remains readable during reconnect because stream and tool state are stored independently of the socket. Dropping the connection does not clear rendered blocks.

## Protocol Side Effects

The reducer returns side-effect intents instead of sending on the socket directly:

```ts
type SideEffectIntent =
  | { type: "SEND_TOOL_ACK"; callId: string }
  | { type: "SCHEDULE_RECONNECT" };
```

The transport executes those intents. This keeps the reducer testable with plain protocol events.

`PING` is answered immediately after parsing, before ordered replay drains. The same `PING` still enters the ordered reducer for timeline state, but the `PONG` cannot wait behind a missing lower `seq` because the server enforces heartbeat deadlines. If chaos mode sends an empty challenge, the client echoes the empty string and continues.

`TOOL_ACK` is sent when the tool card is inserted into render state so the server does not wait for the result path.

## Trace Timeline

The timeline is derived from the same ordered protocol events as the chat. Token rows are grouped by consecutive stream tokens instead of rendering one row per token.

Rows carry stable targets back into the chat panel:

- token group -> text block ID
- tool call/result -> tool block ID and `call_id`
- context snapshot -> context ID and snapshot index

The panel should use `@tanstack/react-virtual`, and components should subscribe to individual rows by ID rather than the entire timeline object.

## Context Inspector

Context snapshots are stored by `context_id` with ordered history. The inspector displays the selected snapshot and the diff from the previous snapshot.

Large context objects are expected in chaos mode. The store should append the snapshot immediately, then compute expensive deep diffs outside the token ingestion path when the payload is large. The tree view should virtualize visible rows and lazily expand children.

## Scaling Notes

For 50 concurrent agent streams, sequencing would need an explicit server-provided turn or stream scope instead of the current local active-turn model. Rendering would also need stronger partitioning by stream ID, per-stream virtualization, and timeline filtering defaults that avoid showing every stream at once.

For responses 100x longer than chat messages, text blocks should be chunked by sequence range or byte size instead of allowing a single text block to grow indefinitely. The timeline should keep summaries hot and load expanded token text lazily.

## Testing Focus

The first permanent tests should cover the sequencing buffer:

- empty buffer
- single event
- duplicate event
- fully reversed events
- gap followed by replayed missing event
- reconnect replay containing already-applied events

The next tests should cover stream block transitions:

- tokens before a tool call
- tool call before any token
- two sequential tool calls
- tool result after reconnect replay

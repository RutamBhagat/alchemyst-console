# Zustand Store Overview

The agent console should use Zustand as a client-session state container around a deterministic protocol reducer. The store is not a generic chat store. Its job is to turn parsed, ordered, deduplicated server protocol events into stable UI state for the chat stream, trace timeline, context inspector, and reconnection flow.

The core invariant is:

> UI state is derived only from parsed, ordered, deduplicated server protocol events for the active server turn. `RESUME.last_seq` is based on the highest contiguous event committed into the render model for that turn, not merely received by the socket.

## Ownership Boundaries

```text
WebSocket worker
  parses raw JSON with Zod
  emits typed WebSocketWorkerEvent

Transport controller
  owns socket lifecycle, reconnect timers, and protocol sends
  sends RESUME, PONG, TOOL_ACK, and USER_MESSAGE
  passes ServerMessage values into the store

Zustand store
  owns ordered protocol application
  owns chat, timeline, context, selection, and connection UI state
  returns side-effect intents for the transport

React components
  select narrow state
  render stable chat blocks and virtualized panels
  reflect store-owned render state without owning protocol progress
```

The WebSocket object should not live in Zustand. It is an external resource owned by the transport layer. Zustand should hold the connection status and enough sequencing state for the transport to decide what to send after reconnect.

## Store Shape

```ts
type AgentConsoleState = {
  connection: ConnectionState;
  activeTurnId: TurnId | null;
  sequencing: SequencingState;
  streams: Record<StreamId, StreamState>;
  toolCalls: Record<CallId, ToolCallState>;
  context: ContextInspectorState;
  timeline: TimelineState;
  selection: SelectionState;
  composer: ComposerState;
  actions: AgentConsoleActions;
};
```

Use one app-level store, created by a client provider. This keeps one obvious path through the protocol. Splitting this into several independent stores would make replay, highlighting, and sequence ownership harder to reason about.

The provided server resets `seq` and replay history for each new `USER_MESSAGE`. The client should therefore reset or replace the active turn sequencing state when it sends a new user message. Older transcript state can remain visible, but duplicate detection, pending buffers, and resume progress are scoped to the active server turn.

The store can be implemented as a vanilla Zustand store and consumed through a provider:

```ts
import { createStore } from "zustand/vanilla";
import { useStore } from "zustand";

export function createAgentConsoleStore() {
  return createStore<AgentConsoleState>()((set, get) => ({
    connection: initialConnection,
    sequencing: initialSequencing,
    streams: {},
    toolCalls: {},
    context: initialContext,
    timeline: initialTimeline,
    selection: initialSelection,
    composer: initialComposer,
    actions: createActions(set, get),
  }));
}
```

For Next.js, the provider should create the store once per browser session with `useRef`. Do not use a request-shared module-global store for state that can differ per user session.

## Zustand Usage Rules

- Use narrow selectors in components.
- Use shallow equality only when selecting small objects or arrays that are intentionally rebuilt.
- Do not select the whole store in chat, timeline, or context panels.
- Do not persist protocol state unless page reload recovery becomes an explicit requirement.
- Keep side effects outside store mutations. Store actions can return side-effect intents that the transport executes.

Example selectors:

```ts
const connectionStatus = useAgentConsoleStore((s) => s.connection.status);
const stream = useAgentConsoleStore((s) => s.streams[streamId]);
const rowIds = useAgentConsoleStore((s) => s.timeline.rowOrder);
const row = useAgentConsoleStore((s) => s.timeline.rowsById[rowId]);
```

The hot path is token ingestion. Components on that path must subscribe to the smallest state they need, or a 30-token-per-second stream will rerender unrelated panels.

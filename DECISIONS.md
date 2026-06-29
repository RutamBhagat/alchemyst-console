# Decisions

## Protocol ownership

Raw WebSocket data is parsed in the worker with the Zod protocol schemas. After that point the app treats messages as protocol values, not unknown JSON. That keeps shape validation at the process boundary and keeps the reducer focused on ordering and rendering.

The WebSocket itself does not live in Zustand. The transport owns the socket, reconnect timers, and sends. The store owns the render model and returns send intents such as `TOOL_ACK`, `RESUME`, and `USER_MESSAGE`. This keeps side effects out of reducer code while still making every protocol send visible at the boundary where it happens.

## Sequence ordering and deduplication

The active turn has one sequencing state: `nextExpectedSeq`, `receivedSeqs`, `pendingBySeq`, and `lastCommittedSeq`.

Incoming messages are accepted once per `seq`. If the next expected sequence is not available, the message waits in `pendingBySeq`. The reducer applies only the contiguous prefix, so out-of-order chaos delivery, replayed messages, and duplicate messages all use the same path. There is no separate replay mode.

`lastCommittedSeq` means "committed into the ordered render model", not "physically painted by React". Tying protocol progress to mounted DOM nodes would break with virtualization, filtering, or collapsed panels. Once the reducer has applied a message and published the next render state, the client can use that sequence as its resume cursor.

New user messages reset sequence state because the backend resets `seq` and history for each turn. Older transcript entries can remain visible, but duplicate detection and resume progress are scoped to the active server turn.

## Heartbeats

`PING` is handled before the ordered gate. The transport must answer with `PONG` immediately, including the empty string for corrupt heartbeat challenges. Waiting behind a missing lower sequence number would turn an application gap into a heartbeat timeout.

The same `PING` still goes through ordered ingestion for the timeline. That means liveness is visible in the trace, but liveness does not own application progress. Heartbeat-only commits also do not count as stream recovery progress when deciding whether a resumed turn is stuck.

## Tool calls and layout stability

Assistant output is stored as stable stream blocks, not as one transcript string. Consecutive tokens append to the current text block. A `TOOL_CALL` appends a tool block after the current text block. A later `TOOL_RESULT` updates the keyed tool call state by `call_id`.

That shape prevents the main failure in streaming chat UIs: inserting a tool card into the middle of mutable text. Text that arrived before a tool call stays in its own block, and the card has a fixed position below it. Later tokens continue in a new or existing text block after the tool block, so the UI does not need to rescan or split a transcript array on every event.

The client sends `TOOL_ACK` as soon as the ordered reducer accepts the `TOOL_CALL` into UI state. I did not add a separate "React painted this exact DOM node" acknowledgement. It would add a worker to UI to worker round trip without changing the contract this app can guarantee: the call is in the render model and will be painted by React.

## Reconnect, resume, and retry

The client sends `RESUME` on reconnect because the protocol requires it and because replay can fill gaps for messages the backend already stored. The cursor is `lastCommittedSeq`, not the highest sequence number ever seen by the socket.

The backend cannot resume an interrupted script. The failure-mode notes show why: a replacement connection aborts the active stream, pending tool calls are cleared, and `RESUME` only replays stored history. A replay can return a prefix, but it cannot generate the missing suffix, a missing `TOOL_RESULT`, or a final `STREAM_END`.

For that reason the client has a bounded fallback. It tries resume first. If two resume attempts produce no non-heartbeat progress, the store restores the checkpoint captured when the user sent the turn and resends the last user message. This is not durable mid-stream recovery. It is a deliberate retry after the backend has shown that replay cannot complete the turn.

The checkpoint is taken at the start of the turn, before server events mutate stream, tool, context, or timeline state. Retrying from that checkpoint avoids leaving a partial failed assistant stream next to the replacement stream.

## Context snapshots

Context snapshots are stored by `context_id` as a history of snapshot entries. The selected context and selected index are UI state, not protocol state.

I did not write a custom JSON tree or diff engine. The project already depends on `@uiw/react-json-view` for collapsed JSON rendering and `virtual-react-json-diff` for diffs. The reducer appends snapshots and keeps the raw objects; diff work happens in the context panel when a snapshot is selected. That keeps the hot protocol path smaller and leaves large context rendering to packages designed for that job.

## Timeline model

The timeline groups consecutive token events for the same stream into one row. Tool calls, tool results, context snapshots, pings, pongs, errors, and stream ends get their own rows.

This keeps the trace usable during token bursts. A row per token would make the timeline noisy and would force more React work for the least useful event type. The full token text is still available by expanding the grouped row, and the chat stream remains the source of truth for rendered assistant text.

Timeline rows and chat blocks point at each other through stable IDs. Selection state stores IDs, not DOM references. Components can scroll with `data-*` attributes when needed, while the store remains a pure render-state owner.

## What I would change for 50 concurrent streams

The current app is shaped for one active agent turn. For an operations dashboard with 50 concurrent streams, I would make stream identity a first-class boundary in the protocol store.

The main change would be a per-stream or per-turn sequencing owner instead of one active sequencing state. The UI would also need stream-level backpressure: paused or offscreen streams should not update visible React state at token frequency. I would keep the same reducer idea, but shard it by stream and aggregate only the small dashboard facts needed on the main screen, such as status, last event time, pending tool count, and error state.

The trace would also need a stream filter by default. A single global timeline is useful for one agent. With 50 streams it becomes an incident log, not a reading surface.

## What I would change for 100x longer responses

For document-length generation, the current "append text into React state" model becomes the wrong storage boundary.

I would keep block IDs and sequence ordering, but store long text chunks outside the hot Zustand object, either in an append-only buffer owned by the stream or in IndexedDB if reload recovery mattered. React state would hold chunk metadata and visible windows, not the full generated document. The chat renderer would virtualize text blocks or pages, and the timeline would store token counts and offsets instead of duplicating assembled text.

Context history would also need retention rules. Keeping every large snapshot forever is fine for this assignment, but full document generation would need a clear cap or explicit export path so a long session does not become an unbounded memory sink.

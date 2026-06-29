# Agent Console

Agent Console is a Next.js debugging surface for a mock context-aware AI agent. It connects to the provided WebSocket backend, renders streamed tokens and tool calls, tracks protocol events in a live timeline, and shows context snapshots with diffs.

The client treats the WebSocket as a protocol boundary. Raw messages are parsed once, ordered by `seq`, deduplicated, and then committed into a Zustand render model that drives chat, trace, context, and recovery UI.

## Features

- Incremental token rendering with stable tool call cards.
- Ordered and deduplicated protocol ingestion for out-of-order chaos delivery.
- Immediate `PONG` handling for server heartbeats, including empty challenges.
- `TOOL_ACK` sends when a tool call is accepted into UI state.
- Reconnect with `RESUME`, followed by bounded turn retry when the backend cannot continue an aborted stream.
- Virtualized trace timeline with token grouping, event filters, and search.
- Context inspector with JSON view, snapshot history, and package-backed diffs.

## Architecture

```text
WebSocket worker
  parse raw JSON with Zod
  post typed protocol events

Transport controller
  own socket lifecycle and reconnect backoff
  send USER_MESSAGE, RESUME, PONG, and TOOL_ACK

Zustand protocol store
  order and deduplicate by seq
  produce chat, timeline, context, and selection state
  return explicit send/reconnect intents

React components
  render stable stream blocks
  virtualize trace rows
  inspect selected context snapshots
```

The main invariant is that UI state is derived from parsed, ordered, deduplicated server events for the active turn. `RESUME.last_seq` uses the highest contiguous sequence committed into the render model, not the highest frame received by the socket.

## State machine

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Connecting: mount
  Connecting --> Connected: socket open
  Connected --> Streaming: USER_MESSAGE
  Streaming --> ToolPending: TOOL_CALL
  ToolPending --> Streaming: TOOL_RESULT
  Streaming --> Connected: STREAM_END
  Connected --> Reconnecting: close/error
  Streaming --> Reconnecting: close/error
  ToolPending --> Reconnecting: close/error
  Reconnecting --> Resuming: socket open
  Resuming --> Streaming: RESUME sent
  Resuming --> Streaming: retry USER_MESSAGE
  Reconnecting --> Reconnecting: exponential backoff
```

`RESUME` is still sent first after reconnect. If replay does not produce non-heartbeat progress after two attempts, the client restores the turn checkpoint and resends the last user message because this backend aborts active scripts on replacement connections.

## Repository layout

| Path | Purpose |
| --- | --- |
| `agent-server/` | Provided mock WebSocket backend. |
| `web/` | Next.js Agent Console app. |
| `docs/` | Store, protocol, and UI design notes. |
| `failure-mode/` | Backend protocol failure-mode analysis for normal and chaos modes. |
| `DECISIONS.md` | Implementation decisions and tradeoffs. |
| `PRODUCT.md` | Product and UI direction. |

## Requirements

- Docker for the backend.
- Bun for the frontend commands used in this repo.
- Node.js 20+ if you run Next.js through another package manager.

## Run locally

Start the backend in normal mode:

```bash
docker build -t agent-server ./agent-server
docker run --rm -p 4747:4747 agent-server
```

Start the web app in another terminal:

```bash
cd web
bun install
bun run dev
```

Open `http://localhost:3000`. The frontend connects to `ws://localhost:4747/ws`.

## Chaos mode

Run the backend with chaos enabled:

```bash
docker run --rm -p 4747:4747 agent-server --mode chaos
```

Chaos mode can drop connections, reorder messages, duplicate events, delay tokens, send empty heartbeat challenges, and emit large context snapshots. The app buffers sequence gaps, ignores duplicate `seq` values, answers heartbeats immediately, and retries the turn if backend replay cannot complete the stream.

## Failure-mode notes

The [`failure-mode/`](./failure-mode) directory documents backend behaviors that affect the client design:

- [`failure-mode/normal.md`](./failure-mode/normal.md) covers normal-mode protocol gaps, including replay-only `RESUME`, non-durable pending tool calls, shared heartbeat/application sequence numbers, and history reset on each `USER_MESSAGE`.
- [`failure-mode/chaos.md`](./failure-mode/chaos.md) covers chaos-mode recovery limits, including forced drops that abort scripts, messages stored before delivery, single-cursor resume problems under reordering, and heartbeat-triggered termination without a resumable terminal state.

Those notes are why the client treats `RESUME` as protocol-compliance replay, not as durable stream recovery. If replay stops making non-heartbeat progress, the app retries the user turn from its checkpoint.

Useful prompts for coverage:

| Prompt terms | Backend script |
| --- | --- |
| `hello`, `hi`, `hey` | Simple token stream. |
| `report`, `summary`, `q3` | Tool call plus context updates. |
| `analyze`, `compare` | Two sequential tool calls. |
| `lookup`, `find`, `search` | Tool call before tokens. |
| `schema`, `database`, `large` | Large context snapshot. |
| `long`, `detailed`, `document` | Long response with tool use. |

## Verification

Run the targeted protocol store tests:

```bash
cd web
bun run test --run src/lib/agent-console-store.test.ts
```

Inspect backend protocol logs after a session:

```bash
curl -s http://localhost:4747/log | python3 -m json.tool
```

The backend records `PONG`, `TOOL_ACK`, `RESUME`, malformed messages, and protocol violations.

## Youtube demo

https://youtu.be/8bsGGsMPEAo

## Screenshots

| View | File |
| --- | --- |
| Streamed response with a tool call | <img width="1476" height="1440" alt="Screenshot_20260619_003248" src="https://github.com/user-attachments/assets/704e4363-0421-4b7b-9fef-a79a8f8fcaa9" /> |
| Trace timeline | <img width="537" height="1440" alt="Screenshot_20260619_003312" src="https://github.com/user-attachments/assets/5925d30c-5869-4657-8194-a4fddcdd29b4" /> |
| Context inspector diff | <img width="1797" height="1440" alt="Screenshot_20260619_003332" src="https://github.com/user-attachments/assets/a2209d1c-bbf5-46e3-8ef0-ca4835ffa21f" /> |

## Notes

Read [`DECISIONS.md`](./DECISIONS.md) for the reasoning behind sequencing, reconnect recovery, tool call rendering, and the limits of this backend's replay-only `RESUME` behavior.

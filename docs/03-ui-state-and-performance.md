# UI State And Performance

The UI should render from stable IDs, not from searches over protocol logs. Chat blocks, tool cards, timeline rows, and context snapshots should each have durable identifiers that allow bidirectional highlighting without rebuilding large structures.

## Timeline State

The timeline should not store one row per token. Consecutive tokens for the same stream should be grouped into one expandable row.

```ts
type TimelineState = {
  rowsById: Record<string, TimelineRow>;
  rowOrder: string[];
  activeFilter: TimelineFilter;
};

type TimelineRow =
  | {
      kind: "token_group";
      id: string;
      streamId: string;
      startSeq: number;
      endSeq: number;
      tokenCount: number;
      text: string;
      startedAt: number;
      endedAt: number;
      targetBlockId: string;
    }
  | {
      kind: "tool_call";
      id: string;
      seq: number;
      callId: string;
      targetBlockId: string;
    }
  | {
      kind: "tool_result";
      id: string;
      seq: number;
      callId: string;
      targetBlockId: string;
    }
  | {
      kind: "context_snapshot";
      id: string;
      seq: number;
      contextId: string;
    }
  | {
      kind: "ping" | "pong" | "error" | "stream_end";
      id: string;
      seq: number;
    };
```

The timeline panel should use `@tanstack/react-virtual`, which is already available in the project dependencies. Components should subscribe to `rowOrder` and then to individual rows by ID. Selecting the full timeline object will cause avoidable rerenders during token bursts.

## Context Inspector State

```ts
type ContextInspectorState = {
  contexts: Record<string, ContextHistory>;
  selectedContextId: string | null;
  selectedSnapshotIndex: number;
};

type ContextHistory = {
  contextId: string;
  snapshots: ContextSnapshotEntry[];
};

type ContextSnapshotEntry = {
  seq: number;
  data: JsonObject;
  previousData: JsonObject | null;
};
```

Large context snapshots are part of chaos mode, so diff rendering and tree rendering must not block token streaming. The store should append the snapshot immediately and keep only the current snapshot plus a pointer to the previous snapshot. Do not introduce a custom JSON diff format or custom deep-diff implementation; the web app already depends on `virtual-react-json-diff` for JSON diffs and `@uiw/react-json-view` for JSON tree rendering.

A good first rule is:

- Small snapshots can render the `virtual-react-json-diff` view directly.
- Large snapshots should defer mounting the diff view until selected or enqueue the package-backed diff work off the hot reducer path.

The tree view should use `@uiw/react-json-view` and render visible or expanded data only. Expansion should reveal child nodes lazily instead of flattening a 500KB object into React elements up front.

## Selection State

```ts
type SelectionState = {
  selectedSeq: number | null;
  selectedCallId: string | null;
  selectedStreamBlockId: string | null;
  selectedTimelineRowId: string | null;
};
```

Timeline rows point to chat block IDs. Chat blocks point back to the relevant timeline row IDs or sequence ranges. Clicking either side updates `selection`; the view layer scrolls the matching element into view.

The store should not hold DOM nodes. DOM lookup belongs to the component layer through stable `data-*` attributes.

## Composer State

```ts
type ComposerState = {
  draft: string;
  sendStatus: "idle" | "sending";
};
```

User messages are local UI entries because the server protocol only sequences server messages. They should not participate in `seq` ordering and should not affect `RESUME.last_seq`.

## Rendering Rules

- Chat renders stable stream blocks.
- Tool cards have fixed placement below the frozen text block that preceded them.
- Timeline rows are virtualized and token rows are grouped.
- Context tree rows are virtualized and expanded lazily.
- Selection and scrolling use stable IDs, not protocol log scans.

This keeps the responsive path free of large synchronous work while still making protocol state visible and debuggable.

import type {
  AgentConsoleState,
  ContextHistory,
  SideEffectIntent,
  StreamState,
  TimelineRow,
  ToolCallState,
} from "@/lib/agent-console-store";
import type { ServerMessage } from "@/lib/protocol";

export function applyOrderedServerEvent(
  state: AgentConsoleState,
  message: ServerMessage,
): { state: AgentConsoleState; intents: SideEffectIntent[] } {
  switch (message.type) {
    case "TOKEN":
      return { state: applyToken(state, message), intents: [] };
    case "TOOL_CALL":
      return applyToolCall(state, message);
    case "TOOL_RESULT":
      return { state: applyToolResult(state, message), intents: [] };
    case "CONTEXT_SNAPSHOT":
      return { state: applyContextSnapshot(state, message), intents: [] };
    case "PING":
      return {
        state: appendTimelineRow(
          appendTimelineRow(state, {
            kind: "ping",
            id: timelineRowId(state, "ping", message.seq),
            seq: message.seq,
          }),
          {
            kind: "pong",
            id: timelineRowId(state, "pong", message.seq),
            seq: message.seq,
          },
        ),
        intents: [],
      };
    case "STREAM_END":
      return { state: applyStreamEnd(state, message), intents: [] };
    case "ERROR":
      return { state: applyProtocolError(state, message), intents: [] };
  }
}

function getOrCreateStream(
  state: AgentConsoleState,
  streamId: string,
): { state: AgentConsoleState; stream: StreamState } {
  const existing = state.streams[streamId];
  if (existing) {
    return { state, stream: existing };
  }

  const stream: StreamState = {
    id: streamId,
    status: "streaming",
    blocks: [],
  };

  return {
    state: {
      ...state,
      streams: {
        ...state.streams,
        [streamId]: stream,
      },
      streamOrder: [...state.streamOrder, streamId],
      transcript: [
        ...state.transcript,
        { kind: "assistant", id: `assistant-${streamId}`, streamId },
      ],
    },
    stream,
  };
}

function applyToken(
  state: AgentConsoleState,
  message: Extract<ServerMessage, { type: "TOKEN" }>,
): AgentConsoleState {
  const prepared = getOrCreateStream(state, message.stream_id);
  const stream = prepared.stream;
  const lastBlock = stream.blocks.at(-1);
  const blockId =
    lastBlock?.kind === "text"
      ? lastBlock.id
      : `text-${message.stream_id}-${message.seq}`;
  const nextBlocks =
    lastBlock?.kind === "text"
      ? [
          ...stream.blocks.slice(0, -1),
          {
            ...lastBlock,
            endSeq: message.seq,
            text: `${lastBlock.text}${message.text}`,
            tokenCount: lastBlock.tokenCount + 1,
          },
        ]
      : [
          ...stream.blocks,
          {
            kind: "text" as const,
            id: blockId,
            streamId: message.stream_id,
            startSeq: message.seq,
            endSeq: message.seq,
            text: message.text,
            tokenCount: 1,
          },
        ];

  const nextStream: StreamState = {
    ...stream,
    status: "streaming",
    blocks: nextBlocks,
  };

  return appendTokenTimelineRow(
    {
      ...prepared.state,
      streams: {
        ...prepared.state.streams,
        [message.stream_id]: nextStream,
      },
      composer: {
        ...prepared.state.composer,
        sendStatus: "idle",
      },
    },
    message,
    blockId,
  );
}

function applyToolCall(
  state: AgentConsoleState,
  message: Extract<ServerMessage, { type: "TOOL_CALL" }>,
): { state: AgentConsoleState; intents: SideEffectIntent[] } {
  const prepared = getOrCreateStream(state, message.stream_id);
  const stream = prepared.stream;
  const blockId = `tool-${message.call_id}`;
  const nextStream: StreamState = {
    ...stream,
    status: "tool_pending",
    blocks: [
      ...stream.blocks,
      {
        kind: "tool",
        id: blockId,
        streamId: message.stream_id,
        callId: message.call_id,
      },
    ],
  };
  const toolCall: ToolCallState = {
    callId: message.call_id,
    streamId: message.stream_id,
    callSeq: message.seq,
    resultSeq: null,
    toolName: message.tool_name,
    args: message.args,
    result: null,
    status: "waiting",
    ack: "pending",
  };
  const nextState = appendTimelineRow(
    {
      ...prepared.state,
      streams: {
        ...prepared.state.streams,
        [message.stream_id]: nextStream,
      },
      toolCalls: {
        ...prepared.state.toolCalls,
        [message.call_id]: toolCall,
      },
    },
    {
      kind: "tool_call",
      id: timelineRowId(state, "tool-call", message.seq),
      seq: message.seq,
      callId: message.call_id,
      toolName: message.tool_name,
      argsSummary: summarizeRecord(message.args),
      targetBlockId: blockId,
    },
  );

  return {
    state: nextState,
    intents: [
      { type: "SEND", message: { type: "TOOL_ACK", call_id: message.call_id } },
    ],
  };
}

function applyToolResult(
  state: AgentConsoleState,
  message: Extract<ServerMessage, { type: "TOOL_RESULT" }>,
): AgentConsoleState {
  const toolCall = state.toolCalls[message.call_id];
  const stream = state.streams[message.stream_id];
  const targetBlockId = `tool-${message.call_id}`;

  if (!toolCall || !stream) {
    throw new Error(`TOOL_RESULT ${message.call_id} arrived before TOOL_CALL`);
  }

  return appendTimelineRow(
    {
      ...state,
      streams: {
        ...state.streams,
        [message.stream_id]: {
          ...stream,
          status: "streaming",
        },
      },
      toolCalls: {
        ...state.toolCalls,
        [message.call_id]: {
          callId: message.call_id,
          streamId: message.stream_id,
          callSeq: toolCall.callSeq,
          resultSeq: message.seq,
          toolName: toolCall.toolName,
          args: toolCall.args,
          result: message.result,
          status: "result",
          ack: toolCall.ack,
        },
      },
    },
    {
      kind: "tool_result",
      id: timelineRowId(state, "tool-result", message.seq),
      seq: message.seq,
      callId: message.call_id,
      resultSummary: summarizeRecord(message.result),
      targetBlockId,
    },
  );
}

function applyContextSnapshot(
  state: AgentConsoleState,
  message: Extract<ServerMessage, { type: "CONTEXT_SNAPSHOT" }>,
): AgentConsoleState {
  const existing = state.context.contexts[message.context_id] ?? {
    contextId: message.context_id,
    snapshots: [],
  };
  const nextHistory: ContextHistory = {
    ...existing,
    snapshots: [
      ...existing.snapshots,
      { seq: message.seq, data: message.data },
    ],
  };

  return appendTimelineRow(
    {
      ...state,
      context: {
        contexts: {
          ...state.context.contexts,
          [message.context_id]: nextHistory,
        },
        selectedContextId: message.context_id,
        selectedSnapshotIndex: nextHistory.snapshots.length - 1,
      },
    },
    {
      kind: "context_snapshot",
      id: timelineRowId(state, "context", message.seq),
      seq: message.seq,
      contextId: message.context_id,
    },
  );
}

function applyStreamEnd(
  state: AgentConsoleState,
  message: Extract<ServerMessage, { type: "STREAM_END" }>,
): AgentConsoleState {
  const stream = state.streams[message.stream_id];
  return appendTimelineRow(
    {
      ...state,
      streams: stream
        ? {
            ...state.streams,
            [message.stream_id]: {
              ...stream,
              status: "ended",
            },
          }
        : state.streams,
    },
    {
      kind: "stream_end",
      id: timelineRowId(state, "stream-end", message.seq),
      seq: message.seq,
    },
  );
}

function applyProtocolError(
  state: AgentConsoleState,
  message: Extract<ServerMessage, { type: "ERROR" }>,
): AgentConsoleState {
  return appendTimelineRow(
    {
      ...state,
      connection: {
        status: "error",
        message: `${message.code}: ${message.message}`,
      },
    },
    {
      kind: "error",
      id: timelineRowId(state, "error", message.seq),
      seq: message.seq,
    },
  );
}

function appendTokenTimelineRow(
  state: AgentConsoleState,
  message: Extract<ServerMessage, { type: "TOKEN" }>,
  targetBlockId: string,
): AgentConsoleState {
  const lastRowId = state.timeline.rowOrder.at(-1);
  const lastRow = lastRowId ? state.timeline.rowsById[lastRowId] : undefined;

  if (
    lastRow?.kind === "token_group" &&
    lastRow.streamId === message.stream_id
  ) {
    return {
      ...state,
      timeline: {
        ...state.timeline,
        rowsById: {
          ...state.timeline.rowsById,
          [lastRow.id]: {
            ...lastRow,
            endSeq: message.seq,
            tokenCount: lastRow.tokenCount + 1,
            text: `${lastRow.text}${message.text}`,
            endedAtMs: Date.now(),
          },
        },
      },
    };
  }

  return appendTimelineRow(state, {
    kind: "token_group",
    id: timelineRowId(state, `tokens-${message.stream_id}`, message.seq),
    streamId: message.stream_id,
    startSeq: message.seq,
    endSeq: message.seq,
    tokenCount: 1,
    text: message.text,
    startedAtMs: Date.now(),
    endedAtMs: Date.now(),
    targetBlockId,
  });
}

function timelineRowId(
  state: AgentConsoleState,
  kind: string,
  seq: number,
): string {
  return `${state.activeTurnId ?? "connection"}-${kind}-${seq}`;
}

function appendTimelineRow(
  state: AgentConsoleState,
  row: TimelineRow,
): AgentConsoleState {
  return {
    ...state,
    timeline: {
      ...state.timeline,
      rowsById: {
        ...state.timeline.rowsById,
        [row.id]: row,
      },
      rowOrder: [...state.timeline.rowOrder, row.id],
    },
  };
}

function summarizeRecord(record: Record<string, unknown>): string {
  const entries = Object.entries(record);
  if (entries.length === 0) {
    return "empty object";
  }

  const visible = entries.slice(0, 3).map(([key, value]) => {
    if (value === null) {
      return `${key}: null`;
    }

    if (Array.isArray(value)) {
      return `${key}: array(${value.length})`;
    }

    if (typeof value === "object") {
      return `${key}: object`;
    }

    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean" ||
      typeof value === "bigint"
    ) {
      return `${key}: ${value.toString()}`;
    }

    return `${key}: ${typeof value}`;
  });

  const remaining = entries.length - visible.length;
  return remaining > 0
    ? `${visible.join(", ")} +${remaining} more`
    : visible.join(", ");
}

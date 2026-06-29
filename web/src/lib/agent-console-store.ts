import { createStore } from "zustand/vanilla";

import { applyOrderedServerEvent } from "@/lib/agent-console-reducer";
import type { ClientMessage, ServerMessage } from "@/lib/protocol";

type ConnectionStatus =
  "idle" | "connecting" | "connected" | "reconnecting" | "closed" | "error";

type ConnectionState = {
  status: ConnectionStatus;
  message: string | null;
};

type SequencingState = {
  turnId: string | null;
  nextExpectedSeq: number;
  receivedSeqs: Set<number>;
  pendingBySeq: Map<number, ServerMessage>;
  lastCommittedSeq: number;
};

export type StreamBlock =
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

export type StreamState = {
  id: string;
  status: "streaming" | "tool_pending" | "ended" | "error";
  blocks: StreamBlock[];
};

export type ToolCallState = {
  callId: string;
  streamId: string;
  callSeq: number;
  resultSeq: number | null;
  toolName: string;
  args: Record<string, unknown>;
  result: Record<string, unknown> | null;
  status: "waiting" | "result";
  ack: "pending" | "sent";
};

export type TimelineRow =
  | {
      kind: "token_group";
      id: string;
      streamId: string;
      startSeq: number;
      endSeq: number;
      tokenCount: number;
      text: string;
      startedAtMs: number;
      endedAtMs: number;
      targetBlockId: string;
    }
  | {
      kind: "tool_call";
      id: string;
      seq: number;
      callId: string;
      toolName: string;
      argsSummary: string;
      targetBlockId: string;
    }
  | {
      kind: "tool_result";
      id: string;
      seq: number;
      callId: string;
      resultSummary: string;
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

export type TimelineEventType = TimelineRow["kind"];

type TimelineState = {
  rowsById: Record<string, TimelineRow>;
  rowOrder: string[];
  filterTypes: TimelineEventType[];
  search: string;
  expandedRowIds: string[];
};

export type ContextSnapshotEntry = {
  seq: number;
  data: Record<string, unknown>;
};

export type ContextHistory = {
  contextId: string;
  snapshots: ContextSnapshotEntry[];
};

type ContextInspectorState = {
  contexts: Record<string, ContextHistory>;
  selectedContextId: string | null;
  selectedSnapshotIndex: number;
};

type SelectionState = {
  selectedSeq: number | null;
  selectedCallId: string | null;
  selectedStreamBlockId: string | null;
  selectedTimelineRowId: string | null;
};

export type TranscriptEntry =
  | {
      kind: "user";
      id: string;
      content: string;
    }
  | {
      kind: "assistant";
      id: string;
      streamId: string;
    };

type ComposerState = {
  draft: string;
  sendStatus: "idle" | "sending";
};

type TurnRetryCheckpoint = {
  activeTurnId: string;
  sequencing: SequencingState;
  streams: Record<string, StreamState>;
  streamOrder: string[];
  toolCalls: Record<string, ToolCallState>;
  context: ContextInspectorState;
  timeline: TimelineState;
  transcript: TranscriptEntry[];
  composer: ComposerState;
};

type RecoveryState = {
  lastUserContent: string | null;
  checkpoint: TurnRetryCheckpoint | null;
  resumeAttemptsSinceProgress: number;
};

export type SideEffectIntent =
  { type: "SEND"; message: ClientMessage } | { type: "RECONNECT" };

type AgentConsoleActions = {
  connectStarted: (isReconnect: boolean) => void;
  connectOpened: () => void;
  connectClosed: (message: string) => SideEffectIntent[];
  connectFailed: (message: string) => SideEffectIntent[];
  setDraft: (draft: string) => void;
  startUserMessage: (content: string) => SideEffectIntent[];
  resumeOrRetryCurrentTurn: () => SideEffectIntent[];
  ingestServerMessage: (message: ServerMessage) => SideEffectIntent[];
  markToolAckSent: (callId: string) => void;
  setTimelineSearch: (search: string) => void;
  toggleTimelineFilterType: (type: TimelineEventType) => void;
  toggleTimelineRowExpanded: (rowId: string) => void;
  selectTimelineRow: (rowId: string) => void;
  selectStreamBlock: (blockId: string) => void;
  selectContextSnapshot: (contextId: string, snapshotIndex: number) => void;
  selectContextSnapshotBySeq: (contextId: string, seq: number) => void;
};

export type AgentConsoleState = {
  connection: ConnectionState;
  activeTurnId: string | null;
  sequencing: SequencingState;
  streams: Record<string, StreamState>;
  streamOrder: string[];
  toolCalls: Record<string, ToolCallState>;
  context: ContextInspectorState;
  timeline: TimelineState;
  selection: SelectionState;
  transcript: TranscriptEntry[];
  composer: ComposerState;
  recovery: RecoveryState;
  actions: AgentConsoleActions;
};

const initialConnection: ConnectionState = {
  status: "idle",
  message: null,
};

const initialRecovery: RecoveryState = {
  lastUserContent: null,
  checkpoint: null,
  resumeAttemptsSinceProgress: 0,
};

function createSequencingState(turnId: string | null): SequencingState {
  return {
    turnId,
    nextExpectedSeq: 1,
    receivedSeqs: new Set(),
    pendingBySeq: new Map(),
    lastCommittedSeq: 0,
  };
}

function createInitialState(): Omit<AgentConsoleState, "actions"> {
  return {
    connection: initialConnection,
    activeTurnId: null,
    sequencing: createSequencingState(null),
    streams: {},
    streamOrder: [],
    toolCalls: {},
    context: {
      contexts: {},
      selectedContextId: null,
      selectedSnapshotIndex: 0,
    },
    timeline: {
      rowsById: {},
      rowOrder: [],
      filterTypes: [],
      search: "",
      expandedRowIds: [],
    },
    selection: {
      selectedSeq: null,
      selectedCallId: null,
      selectedStreamBlockId: null,
      selectedTimelineRowId: null,
    },
    transcript: [],
    composer: {
      draft: "",
      sendStatus: "idle",
    },
    recovery: initialRecovery,
  };
}

function advancesActiveTurn(message: ServerMessage): boolean {
  return message.type !== "PING" && message.type !== "ERROR";
}

export function createAgentConsoleStore() {
  return createStore<AgentConsoleState>()((set, get) => ({
    ...createInitialState(),
    actions: createActions(set, get),
  }));
}

export type AgentConsoleStore = ReturnType<typeof createAgentConsoleStore>;

function createActions(
  set: (
    partial:
      | Partial<AgentConsoleState>
      | ((state: AgentConsoleState) => Partial<AgentConsoleState>),
  ) => void,
  get: () => AgentConsoleState,
): AgentConsoleActions {
  return {
    connectStarted(isReconnect) {
      set({
        connection: {
          status: isReconnect ? "reconnecting" : "connecting",
          message: null,
        },
      });
    },
    connectOpened() {
      set({
        connection: {
          status: "connected",
          message: null,
        },
      });
    },
    connectClosed(message) {
      set({
        connection: {
          status: "closed",
          message,
        },
        composer: {
          ...get().composer,
          sendStatus: "idle",
        },
      });
      return [{ type: "RECONNECT" }];
    },
    connectFailed(message) {
      set({
        connection: {
          status: "error",
          message,
        },
      });
      return [{ type: "RECONNECT" }];
    },
    setDraft(draft) {
      set({
        composer: {
          ...get().composer,
          draft,
        },
      });
    },
    startUserMessage(content) {
      const trimmed = content.trim();
      if (!trimmed) {
        return [];
      }

      const turnId = `turn-${Date.now()}`;
      const userEntry: TranscriptEntry = {
        kind: "user",
        id: `${turnId}-user`,
        content: trimmed,
      };

      set((state) => {
        const sequencing = createSequencingState(turnId);
        const transcript = [...state.transcript, userEntry];
        const composer: ComposerState = {
          draft: "",
          sendStatus: "sending",
        };

        return {
          activeTurnId: turnId,
          sequencing,
          transcript,
          composer,
          recovery: {
            lastUserContent: trimmed,
            checkpoint: {
              activeTurnId: turnId,
              sequencing,
              streams: state.streams,
              streamOrder: state.streamOrder,
              toolCalls: state.toolCalls,
              context: state.context,
              timeline: state.timeline,
              transcript,
              composer,
            },
            resumeAttemptsSinceProgress: 0,
          },
        };
      });

      return [
        { type: "SEND", message: { type: "USER_MESSAGE", content: trimmed } },
      ];
    },
    resumeOrRetryCurrentTurn() {
      const state = get();
      const recovery = state.recovery;

      if (!recovery.checkpoint) {
        return [];
      }

      if (
        recovery.lastUserContent &&
        recovery.resumeAttemptsSinceProgress >= 2
      ) {
        const checkpoint = recovery.checkpoint;

        set({
          activeTurnId: checkpoint.activeTurnId,
          sequencing: checkpoint.sequencing,
          streams: checkpoint.streams,
          streamOrder: checkpoint.streamOrder,
          toolCalls: checkpoint.toolCalls,
          context: checkpoint.context,
          timeline: checkpoint.timeline,
          selection: {
            selectedSeq: null,
            selectedCallId: null,
            selectedStreamBlockId: null,
            selectedTimelineRowId: null,
          },
          transcript: checkpoint.transcript,
          composer: checkpoint.composer,
          recovery: {
            ...recovery,
            resumeAttemptsSinceProgress: 0,
          },
        });

        return [
          {
            type: "SEND",
            message: {
              type: "USER_MESSAGE",
              content: recovery.lastUserContent,
            },
          },
        ];
      }

      set({
        recovery: {
          ...recovery,
          resumeAttemptsSinceProgress: recovery.resumeAttemptsSinceProgress + 1,
        },
      });

      return [
        {
          type: "SEND",
          message: {
            type: "RESUME",
            last_seq: state.sequencing.lastCommittedSeq,
          },
        },
      ];
    },
    ingestServerMessage(message) {
      const intents: SideEffectIntent[] = [];
      const sequencing = get().sequencing;
      const wasAlreadyReceived = sequencing.receivedSeqs.has(message.seq);

      if (message.type === "PING" && !wasAlreadyReceived) {
        intents.push({
          type: "SEND",
          message: { type: "PONG", echo: message.challenge },
        });

        const recoveryIntents = get().actions.resumeOrRetryCurrentTurn();
        intents.push(...recoveryIntents);

        if (
          recoveryIntents.some(
            (intent) =>
              intent.type === "SEND" && intent.message.type === "USER_MESSAGE",
          )
        ) {
          return intents;
        }
      }

      set((state) => {
        const sequencing = state.sequencing;
        if (sequencing.receivedSeqs.has(message.seq)) {
          return {};
        }

        const receivedSeqs = new Set(sequencing.receivedSeqs);
        const pendingBySeq = new Map(sequencing.pendingBySeq);
        receivedSeqs.add(message.seq);
        pendingBySeq.set(message.seq, message);

        let nextExpectedSeq = sequencing.nextExpectedSeq;
        let lastCommittedSeq = sequencing.lastCommittedSeq;
        let nextState: AgentConsoleState = {
          ...state,
          sequencing: {
            ...sequencing,
            receivedSeqs,
            pendingBySeq,
          },
        };

        while (pendingBySeq.has(nextExpectedSeq)) {
          const next = pendingBySeq.get(nextExpectedSeq);
          if (!next) {
            break;
          }

          pendingBySeq.delete(next.seq);
          const applied = applyOrderedServerEvent(nextState, next);
          nextState = applied.state;
          intents.push(...applied.intents);

          lastCommittedSeq = next.seq;
          nextExpectedSeq += 1;
          nextState = {
            ...nextState,
            sequencing: {
              ...nextState.sequencing,
              receivedSeqs,
              pendingBySeq,
              nextExpectedSeq,
              lastCommittedSeq,
            },
            recovery:
              next.type === "STREAM_END"
                ? initialRecovery
                : advancesActiveTurn(next)
                  ? {
                      ...nextState.recovery,
                      resumeAttemptsSinceProgress: 0,
                    }
                  : {
                      ...nextState.recovery,
                    },
          };
        }

        return nextState;
      });

      return intents;
    },
    markToolAckSent(callId) {
      set((state) => {
        const toolCall = state.toolCalls[callId];
        if (!toolCall) {
          return {};
        }

        return {
          toolCalls: {
            ...state.toolCalls,
            [callId]: {
              ...toolCall,
              ack: "sent",
            },
          },
        };
      });
    },
    setTimelineSearch(search) {
      set((state) => ({
        timeline: {
          ...state.timeline,
          search,
        },
      }));
    },
    toggleTimelineFilterType(type) {
      set((state) => {
        const enabled = state.timeline.filterTypes.includes(type);
        const filterTypes = enabled
          ? state.timeline.filterTypes.filter((entry) => entry !== type)
          : [...state.timeline.filterTypes, type];

        return {
          timeline: {
            ...state.timeline,
            filterTypes,
          },
        };
      });
    },
    toggleTimelineRowExpanded(rowId) {
      set((state) => {
        const expanded = state.timeline.expandedRowIds.includes(rowId);
        const expandedRowIds = expanded
          ? state.timeline.expandedRowIds.filter((entry) => entry !== rowId)
          : [...state.timeline.expandedRowIds, rowId];

        return {
          timeline: {
            ...state.timeline,
            expandedRowIds,
          },
        };
      });
    },
    selectTimelineRow(rowId) {
      set((state) => {
        const row = state.timeline.rowsById[rowId];
        if (!row) {
          return {};
        }

        return {
          selection: selectionFromTimelineRow(row),
        };
      });
    },
    selectStreamBlock(blockId) {
      set((state) => {
        const rowId = findTimelineRowForBlock(state.timeline, blockId);
        const row = rowId ? state.timeline.rowsById[rowId] : undefined;

        return {
          selection: {
            selectedSeq: row ? timelineRowStartSeq(row) : null,
            selectedCallId:
              row?.kind === "tool_call" || row?.kind === "tool_result"
                ? row.callId
                : null,
            selectedStreamBlockId: blockId,
            selectedTimelineRowId: rowId,
          },
        };
      });
    },
    selectContextSnapshot(contextId, snapshotIndex) {
      set((state) => {
        const context = state.context.contexts[contextId];
        if (!context || !context.snapshots[snapshotIndex]) {
          return {};
        }

        return {
          context: {
            ...state.context,
            selectedContextId: contextId,
            selectedSnapshotIndex: snapshotIndex,
          },
        };
      });
    },
    selectContextSnapshotBySeq(contextId, seq) {
      const context = get().context.contexts[contextId];
      const snapshotIndex =
        context?.snapshots.findIndex((snapshot) => snapshot.seq === seq) ?? -1;

      if (snapshotIndex < 0) {
        return;
      }

      get().actions.selectContextSnapshot(contextId, snapshotIndex);
    },
  };
}

function selectionFromTimelineRow(row: TimelineRow): SelectionState {
  return {
    selectedSeq: timelineRowStartSeq(row),
    selectedCallId:
      row.kind === "tool_call" || row.kind === "tool_result"
        ? row.callId
        : null,
    selectedStreamBlockId: "targetBlockId" in row ? row.targetBlockId : null,
    selectedTimelineRowId: row.id,
  };
}

function timelineRowStartSeq(row: TimelineRow): number {
  return row.kind === "token_group" ? row.startSeq : row.seq;
}

function findTimelineRowForBlock(
  timeline: TimelineState,
  blockId: string,
): string | null {
  for (const rowId of timeline.rowOrder) {
    const row = timeline.rowsById[rowId];
    if (row && "targetBlockId" in row && row.targetBlockId === blockId) {
      return rowId;
    }
  }

  return null;
}

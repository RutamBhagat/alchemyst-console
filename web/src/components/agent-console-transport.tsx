"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
} from "react";

import { useAgentConsoleStoreApi } from "@/components/agent-console-store-provider";
import type { SideEffectIntent } from "@/lib/agent-console-store";
import type { ClientMessage } from "@/lib/protocol";
import {
  createWebSocketWorkerClient,
  type WebSocketWorkerClient,
} from "@/lib/websocket-worker-client";

export const WEBSOCKET_URL = "ws://localhost:4747/ws";

const INITIAL_RECONNECT_DELAY_MS = 500;
const MAX_RECONNECT_DELAY_MS = 10_000;
const TransportSendContext = createContext<
  ((message: ClientMessage) => void) | null
>(null);

export function AgentConsoleTransport({ children }: { children: ReactNode }) {
  const store = useAgentConsoleStoreApi();
  const workerRef = useRef<WebSocketWorkerClient | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reconnectAttemptRef = useRef(0);
  const hasOpenedRef = useRef(false);
  const sendMessage = useCallback((message: ClientMessage) => {
    workerRef.current?.send(message);
  }, []);

  useEffect(() => {
    function executeIntents(intents: SideEffectIntent[]) {
      for (const intent of intents) {
        if (intent.type === "SEND") {
          sendMessage(intent.message);
          if (intent.message.type === "TOOL_ACK") {
            store.getState().actions.markToolAckSent(intent.message.call_id);
          }
          continue;
        }

        scheduleReconnect();
      }
    }

    function connect(isReconnect: boolean) {
      store.getState().actions.connectStarted(isReconnect);
      workerRef.current?.connect(WEBSOCKET_URL);
    }

    function scheduleReconnect() {
      if (reconnectTimerRef.current) {
        return;
      }

      const delay = Math.min(
        INITIAL_RECONNECT_DELAY_MS * 2 ** reconnectAttemptRef.current,
        MAX_RECONNECT_DELAY_MS,
      );
      reconnectAttemptRef.current += 1;

      reconnectTimerRef.current = setTimeout(() => {
        reconnectTimerRef.current = null;
        connect(true);
      }, delay);
    }

    workerRef.current = createWebSocketWorkerClient((event) => {
      const actions = store.getState().actions;

      if (event.type === "OPEN") {
        const shouldResume = hasOpenedRef.current;
        hasOpenedRef.current = true;
        if (shouldResume) {
          sendMessage({
            type: "RESUME",
            last_seq: actions.lastCommittedSeq(),
          });
        }
        reconnectAttemptRef.current = 0;
        actions.connectOpened();
        return;
      }

      if (event.type === "MESSAGE") {
        executeIntents(actions.ingestServerMessage(event.message));
        return;
      }

      if (event.type === "CLOSE") {
        executeIntents(
          actions.connectClosed(
            event.wasClean
              ? `Closed with code ${event.code}`
              : `Connection lost with code ${event.code}`,
          ),
        );
        return;
      }

      executeIntents(actions.connectFailed(event.message));
    });

    connect(false);

    return () => {
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      workerRef.current?.dispose();
      workerRef.current = null;
    };
  }, [sendMessage, store]);

  return (
    <TransportSendContext.Provider value={sendMessage}>
      {children}
    </TransportSendContext.Provider>
  );
}

export function useTransportSend() {
  const sendMessage = useContext(TransportSendContext);
  if (!sendMessage) {
    throw new Error(
      "useTransportSend must be used within AgentConsoleTransport",
    );
  }

  return sendMessage;
}

import type { ClientMessage } from "@/lib/protocol";
import type {
  WebSocketWorkerCommand,
  WebSocketWorkerEvent,
} from "@/lib/websocket-worker-protocol";

export type {
  WebSocketWorkerCommand,
  WebSocketWorkerEvent,
} from "@/lib/websocket-worker-protocol";

export type WebSocketWorkerClient = {
  connect: (url: string, protocols?: string | string[]) => void;
  send: (message: ClientMessage) => void;
  close: (code?: number, reason?: string) => void;
  dispose: () => void;
};

export function createWebSocketWorkerClient(
  onEvent: (event: WebSocketWorkerEvent) => void,
): WebSocketWorkerClient {
  const worker = new Worker(
    new URL("../workers/websocket-client.worker.ts", import.meta.url),
    { type: "module" },
  );

  worker.onmessage = (event: MessageEvent<WebSocketWorkerEvent>) => {
    onEvent(event.data);
  };

  return {
    connect(url, protocols) {
      worker.postMessage({
        type: "CONNECT",
        url,
        protocols,
      } satisfies WebSocketWorkerCommand);
    },
    send(message) {
      worker.postMessage({
        type: "SEND",
        message,
      } satisfies WebSocketWorkerCommand);
    },
    close(code, reason) {
      worker.postMessage({
        type: "CLOSE",
        code,
        reason,
      } satisfies WebSocketWorkerCommand);
    },
    dispose() {
      worker.terminate();
    },
  };
}

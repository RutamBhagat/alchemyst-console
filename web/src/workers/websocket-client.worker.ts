import { parseServerMessage, serializeClientMessage } from "@/lib/protocol";
import { webSocketWorkerCommandSchema } from "@/lib/websocket-worker-protocol";
import type {
  WebSocketWorkerCommand,
  WebSocketWorkerEvent,
} from "@/lib/websocket-worker-protocol";

let socket: WebSocket | undefined;

function postWorkerEvent(event: WebSocketWorkerEvent) {
  self.postMessage(event);
}

function connect(
  command: Extract<WebSocketWorkerCommand, { type: "CONNECT" }>,
) {
  socket?.close();
  socket = new WebSocket(command.url, command.protocols);

  socket.onopen = () => {
    postWorkerEvent({ type: "OPEN" });
  };

  socket.onmessage = (event) => {
    if (typeof event.data !== "string") {
      postWorkerEvent({
        type: "ERROR",
        message: "Received non-text WebSocket message",
      });
      return;
    }

    try {
      postWorkerEvent({
        type: "MESSAGE",
        message: parseServerMessage(event.data),
      });
    } catch (error) {
      postWorkerEvent({
        type: "ERROR",
        message:
          error instanceof Error
            ? error.message
            : "Received invalid WebSocket message",
      });
    }
  };

  socket.onclose = (event) => {
    socket = undefined;
    postWorkerEvent({
      type: "CLOSE",
      code: event.code,
      reason: event.reason,
      wasClean: event.wasClean,
    });
  };

  socket.onerror = () => {
    postWorkerEvent({
      type: "ERROR",
      message: "WebSocket error",
    });
  };
}

self.onmessage = (event: MessageEvent<unknown>) => {
  const command = webSocketWorkerCommandSchema.parse(event.data);

  if (command.type === "CONNECT") {
    connect(command);
    return;
  }

  if (command.type === "SEND") {
    if (socket?.readyState !== WebSocket.OPEN) {
      throw new Error("Cannot send before WebSocket is open");
    }

    socket.send(serializeClientMessage(command.message));
    return;
  }

  socket?.close(command.code, command.reason);
  socket = undefined;
};

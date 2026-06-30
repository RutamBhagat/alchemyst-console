/// <reference lib="webworker" />

import { workerInputMessageSchema } from "@/workers/protocol";
import type { WorkerOutputMessage } from "@/workers/protocol";
import { serverMessageSchema } from "@/lib/protocol";
import type { ClientMessage } from "@/lib/protocol";
import { tryCatchSync } from "@/lib/try-catch";

declare const self: DedicatedWorkerGlobalScope;

const SERVER_URL = "ws://localhost:4747/ws";

let socket: WebSocket | null = null;

function postWorkerError(message: string) {
  const payload: WorkerOutputMessage = {
    type: "WORKER_ERROR",
    message,
  };

  self.postMessage(payload);
}

function sendToServer(message: ClientMessage) {
  if (socket?.readyState !== WebSocket.OPEN) {
    postWorkerError("Agent server is not connected.");
    return;
  }

  socket.send(JSON.stringify(message));
}

function connect() {
  socket = new WebSocket(SERVER_URL);

  socket.onmessage = (event: MessageEvent<string>) => {
    const [rawMessage, parseError] = tryCatchSync<unknown>(() =>
      JSON.parse(event.data),
    );

    if (parseError) {
      postWorkerError("Agent server sent invalid JSON.");
      return;
    }

    const message = serverMessageSchema.safeParse(rawMessage);

    if (!message.success) {
      postWorkerError("Agent server sent an invalid message.");
      return;
    }

    if (message.data.type === "PING") {
      sendToServer({
        type: "PONG",
        echo: message.data.challenge,
      });
    }

    if (message.data.type === "TOOL_CALL") {
      sendToServer({
        type: "TOOL_ACK",
        call_id: message.data.call_id,
      });
    }

    const payload: WorkerOutputMessage = {
      type: "SERVER_MESSAGE",
      message: message.data,
    };

    self.postMessage(payload);
  };

  socket.onerror = () => {
    postWorkerError("Agent server WebSocket failed.");
  };

  socket.onclose = () => {
    socket = null;
  };
}

self.onmessage = (event: MessageEvent<unknown>) => {
  const message = workerInputMessageSchema.safeParse(event.data);

  if (!message.success) {
    postWorkerError("Worker received an invalid message.");
    return;
  }

  if (message.data.type === "CLIENT_MESSAGE") {
    sendToServer(message.data.message);
  }
};

connect();

export {};

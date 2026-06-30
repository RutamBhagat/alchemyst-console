/// <reference lib="webworker" />

import { workerInputMessageSchema } from "@/workers/protocol";
import type { WorkerOutputMessage } from "@/workers/protocol";

declare const self: DedicatedWorkerGlobalScope;

const postWorkerError = (message: string) => {
  const payload: WorkerOutputMessage = {
    type: "WORKER_ERROR",
    message,
  };

  self.postMessage(payload);
};

self.onmessage = (event: MessageEvent<unknown>) => {
  const message = workerInputMessageSchema.safeParse(event.data);

  if (!message.success) {
    postWorkerError("Worker received an invalid message.");
    return;
  }

  if (
    message.data.type === "SERVER_MESSAGE" &&
    message.data.message.type === "PING"
  ) {
    const payload: WorkerOutputMessage = {
      type: "CLIENT_MESSAGE",
      message: {
        type: "PONG",
        echo: message.data.message.challenge,
      },
    };

    self.postMessage(payload);
  }
};

export {};

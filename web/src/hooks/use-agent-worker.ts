"use client";

import { useEffect, useRef } from "react";

import { workerOutputMessageSchema } from "@/workers/protocol";
import type { ClientMessage, ServerMessage } from "@/lib/protocol";

type UseAgentWorkerInput = {
  onServerMessage?: (message: ServerMessage) => void;
};

export function useAgentWorker({ onServerMessage }: UseAgentWorkerInput = {}) {
  const workerRef = useRef<Worker | null>(null);
  const onServerMessageRef = useRef(onServerMessage);

  onServerMessageRef.current = onServerMessage;

  useEffect(() => {
    const worker = new Worker(
      new URL("../workers/agent.worker.ts", import.meta.url),
      { type: "module" },
    );

    workerRef.current = worker;

    worker.onmessage = (event: MessageEvent<unknown>) => {
      const message = workerOutputMessageSchema.safeParse(event.data);

      if (!message.success) {
        console.error("Worker sent an invalid message.", message.error);
        return;
      }

      if (message.data.type === "WORKER_ERROR") {
        console.error(message.data.message);
        return;
      }

      if (message.data.type === "SERVER_MESSAGE") {
        onServerMessageRef.current?.(message.data.message);
      }
    };

    worker.onerror = (event) => {
      console.error("Worker failed.", event.message);
    };

    return () => {
      worker.terminate();
      workerRef.current = null;
    };
  }, []);

  function sendMessage(message: ClientMessage) {
    workerRef.current?.postMessage({
      type: "CLIENT_MESSAGE",
      message,
    });
  }

  return { sendMessage };
}

"use client";

import { useEffect, useRef } from "react";

import { workerOutputMessageSchema } from "@/workers/protocol";

export function useAgentWorker() {
  const workerRef = useRef<Worker | null>(null);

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

  return workerRef;
}

import { z } from "zod";

import { clientMessageSchema } from "@/lib/protocol";

export const workerInputMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("CLIENT_MESSAGE"),
    message: clientMessageSchema,
  }),
]);

export type WorkerInputMessage = z.infer<typeof workerInputMessageSchema>;

export const workerOutputMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("WORKER_ERROR"),
    message: z.string(),
  }),
]);

export type WorkerOutputMessage = z.infer<typeof workerOutputMessageSchema>;

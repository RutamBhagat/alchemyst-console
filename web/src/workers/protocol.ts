import { z } from "zod";

import { clientMessageSchema, serverMessageSchema } from "@/lib/protocol";

export const workerInputMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("CLIENT_MESSAGE"),
    message: clientMessageSchema,
  }),
  z.object({
    type: z.literal("SERVER_MESSAGE"),
    message: serverMessageSchema,
  }),
]);

export type WorkerInputMessage = z.infer<typeof workerInputMessageSchema>;

export const workerOutputMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("CLIENT_MESSAGE"),
    message: clientMessageSchema,
  }),
  z.object({
    type: z.literal("SERVER_MESSAGE"),
    message: serverMessageSchema,
  }),
  z.object({
    type: z.literal("WORKER_ERROR"),
    message: z.string(),
  }),
]);

export type WorkerOutputMessage = z.infer<typeof workerOutputMessageSchema>;

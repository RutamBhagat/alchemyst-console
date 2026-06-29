import { clientMessageSchema } from "@/lib/protocol";
import type { ServerMessage } from "@/lib/protocol";
import { z } from "zod";

export const webSocketWorkerCommandSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("CONNECT"),
    url: z.string().min(1),
    protocols: z.union([z.string(), z.array(z.string())]).optional(),
  }),
  z.object({
    type: z.literal("SEND"),
    message: clientMessageSchema,
  }),
  z.object({
    type: z.literal("CLOSE"),
    code: z
      .union([z.literal(1000), z.number().int().min(3000).max(4999)])
      .optional(),
    reason: z.string().optional(),
  }),
]);

export type WebSocketWorkerCommand = z.infer<
  typeof webSocketWorkerCommandSchema
>;

export type WebSocketWorkerEvent =
  | {
      type: "OPEN";
    }
  | {
      type: "MESSAGE";
      message: ServerMessage;
    }
  | {
      type: "CLOSE";
      code: number;
      reason: string;
      wasClean: boolean;
    }
  | {
      type: "ERROR";
      message: string;
    };

import { z } from "zod";

const protocolObjectSchema = z.record(z.string(), z.unknown());
const sequenceSchema = z.number().int().nonnegative();

export const serverMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("TOKEN"),
    seq: sequenceSchema,
    text: z.string(),
    stream_id: z.string(),
  }),
  z.object({
    type: z.literal("TOOL_CALL"),
    seq: sequenceSchema,
    call_id: z.string(),
    tool_name: z.string(),
    args: protocolObjectSchema,
    stream_id: z.string(),
  }),
  z.object({
    type: z.literal("TOOL_RESULT"),
    seq: sequenceSchema,
    call_id: z.string(),
    result: protocolObjectSchema,
    stream_id: z.string(),
  }),
  z.object({
    type: z.literal("CONTEXT_SNAPSHOT"),
    seq: sequenceSchema,
    context_id: z.string(),
    data: protocolObjectSchema,
  }),
  z.object({
    type: z.literal("PING"),
    seq: sequenceSchema,
    challenge: z.string(),
  }),
  z.object({
    type: z.literal("STREAM_END"),
    seq: sequenceSchema,
    stream_id: z.string(),
  }),
  z.object({
    type: z.literal("ERROR"),
    seq: sequenceSchema,
    code: z.string(),
    message: z.string(),
  }),
]);

export type ServerMessage = z.infer<typeof serverMessageSchema>;

export const clientMessageSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("USER_MESSAGE"),
    content: z.string(),
  }),
  z.object({
    type: z.literal("PONG"),
    echo: z.string(),
  }),
  z.object({
    type: z.literal("RESUME"),
    last_seq: sequenceSchema,
  }),
  z.object({
    type: z.literal("TOOL_ACK"),
    call_id: z.string(),
  }),
]);

export type ClientMessage = z.infer<typeof clientMessageSchema>;

export function parseServerMessage(rawMessage: string): ServerMessage {
  const parsedMessage: unknown = JSON.parse(rawMessage);

  return serverMessageSchema.parse(parsedMessage);
}

export function serializeClientMessage(message: ClientMessage): string {
  return JSON.stringify(clientMessageSchema.parse(message));
}

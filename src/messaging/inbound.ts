import { setContextToken } from "../storage/state-store.js";

export type LumiiInboundEvent = {
  accountId: string;
  from: string;
  text?: string;
  contextToken?: string;
  messageId?: string;
  ts?: number;
};

/**
 * Parse and normalize inbound webhook/event payload from Lumii.
 * Replace implementation with real Lumii schema mapping.
 */
export function parseLumiiInboundEvent(payload: unknown): LumiiInboundEvent | null {
  if (!payload || typeof payload !== "object") return null;
  const event = payload as Record<string, unknown>;
  const accountId = typeof event.accountId === "string" ? event.accountId.trim() : "";
  const from = typeof event.from === "string" ? event.from.trim() : "";
  if (!accountId || !from) return null;
  return {
    accountId,
    from,
    text: typeof event.text === "string" ? event.text : undefined,
    contextToken: typeof event.contextToken === "string" ? event.contextToken : undefined,
    messageId: typeof event.messageId === "string" ? event.messageId : undefined,
    ts: typeof event.ts === "number" ? event.ts : undefined,
  };
}

export async function persistLumiiContextToken(event: LumiiInboundEvent): Promise<void> {
  if (!event.contextToken) return;
  await setContextToken(event.accountId, event.from, event.contextToken);
}


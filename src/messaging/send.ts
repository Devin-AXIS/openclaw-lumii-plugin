import type { LumiiClient } from "../api/lumii-client.js";

export async function sendLumiiText(params: {
  client: LumiiClient;
  accountId: string;
  to: string;
  text: string;
}): Promise<{ messageId: string }> {
  const result = await params.client.sendMessage({
    accountId: params.accountId,
    to: params.to,
    text: params.text,
  });
  return { messageId: result.messageId };
}

export async function sendLumiiProactiveText(params: {
  client: LumiiClient;
  accountId: string;
  to: string;
  text: string;
}): Promise<{ messageId: string }> {
  // Same sending endpoint for now. Keep a separate function so scheduler-specific
  // policy can evolve without touching normal reply path.
  return await sendLumiiText(params);
}


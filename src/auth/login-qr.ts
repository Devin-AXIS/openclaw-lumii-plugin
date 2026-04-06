import { randomUUID } from "node:crypto";
import type { LumiiClient } from "../api/lumii-client.js";

export type LumiiQrStatus = "wait" | "scanned" | "confirmed" | "expired";

export type LumiiQrStartResult = {
  sessionKey: string;
  qrcodeUrl?: string;
  message: string;
};

export type LumiiQrWaitResult = {
  connected: boolean;
  message: string;
  accountId?: string;
  token?: string;
  refreshToken?: string;
  baseUrl?: string;
  userId?: string;
};

export async function startLumiiLoginWithQr(client: LumiiClient): Promise<LumiiQrStartResult> {
  const result = await client.startQrSession();
  return {
    sessionKey: result.sessionKey || randomUUID(),
    qrcodeUrl: result.qrcodeUrl,
    message: result.message || "Scan the Lumii QR code to continue.",
  };
}

export async function waitForLumiiLogin(
  client: LumiiClient,
  sessionKey: string,
  timeoutMs = 8 * 60_000,
  onQrRefresh?: (qrcodeUrl: string) => Promise<void> | void,
): Promise<LumiiQrWaitResult> {
  const deadline = Date.now() + timeoutMs;
  let refreshCount = 0;
  const maxRefreshCount = 3;

  while (Date.now() < deadline) {
    const status = await client.getQrStatus(sessionKey);
    if (status.status === "confirmed") {
      return {
        connected: true,
        message: "Lumii connected successfully.",
        accountId: status.accountId,
        token: status.token,
        refreshToken: status.refreshToken,
        baseUrl: status.baseUrl,
        userId: status.userId,
      };
    }

    if (status.status === "expired") {
      refreshCount += 1;
      if (refreshCount > maxRefreshCount) {
        return {
          connected: false,
          message: "QR expired too many times. Please restart login.",
        };
      }

      const refreshed = await client.refreshQrSession(sessionKey);
      if (refreshed.qrcodeUrl) {
        await onQrRefresh?.(refreshed.qrcodeUrl);
      }
    }

    await new Promise((resolve) => setTimeout(resolve, 1000));
  }

  return {
    connected: false,
    message: "Timed out waiting for Lumii QR confirmation.",
  };
}


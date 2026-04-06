export type LumiiStartQrResponse = {
  sessionKey?: string;
  qrcodeUrl?: string;
  qrCodeUrl?: string;
  pairing_code?: string;
  device_code?: string;
  verification_uri?: string;
  message?: string;
};

export type LumiiQrStatusResponse = {
  status: "wait" | "scanned" | "confirmed" | "expired";
  accountId?: string;
  token?: string;
  refreshToken?: string;
  baseUrl?: string;
  userId?: string;
};

export type LumiiRefreshQrResponse = {
  qrcodeUrl?: string;
};

export type LumiiSendMessageInput = {
  accountId: string;
  to: string;
  text?: string;
  mediaId?: string;
  mediaType?: string;
};

export type LumiiUploadMediaInput = {
  accountId: string;
  fileName: string;
  mimeType: string;
  bytes: Buffer;
};

export type LumiiUploadMediaResponse = {
  mediaId: string;
  mimeType?: string;
  size?: number;
};

export type LumiiSendMessageResponse = {
  messageId: string;
};

export type LumiiClient = {
  startQrSession(): Promise<LumiiStartQrResponse>;
  getQrStatus(sessionKey: string): Promise<LumiiQrStatusResponse>;
  refreshQrSession(sessionKey: string): Promise<LumiiRefreshQrResponse>;
  uploadMedia(input: LumiiUploadMediaInput): Promise<LumiiUploadMediaResponse>;
  sendMessage(input: LumiiSendMessageInput): Promise<LumiiSendMessageResponse>;
};

type LumiiHttpClientOptions = {
  baseUrl: string;
  token?: string;
  timeoutMs?: number;
};

async function requestJson<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<T> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(url, { ...init, signal: controller.signal });
    const raw = await response.text();
    if (!response.ok) {
      throw new Error(`Lumii API ${response.status}: ${raw}`);
    }
    return JSON.parse(raw) as T;
  } finally {
    clearTimeout(timer);
  }
}

async function requestJsonOrNull<T>(
  url: string,
  init: RequestInit,
  timeoutMs: number,
): Promise<T | null> {
  try {
    return await requestJson<T>(url, init, timeoutMs);
  } catch {
    return null;
  }
}

function toQrImageUrl(rawPayload: string): string {
  return `https://api.qrserver.com/v1/create-qr-code/?size=512x512&data=${encodeURIComponent(rawPayload)}`;
}

function normalizeStartResponse(resp: LumiiStartQrResponse | null): LumiiStartQrResponse | null {
  if (!resp) return null;
  const qrcodeUrl = resp.qrcodeUrl?.trim() || resp.qrCodeUrl?.trim();
  if (qrcodeUrl) {
    return { ...resp, qrcodeUrl };
  }
  const pairingCode = resp.pairing_code?.trim();
  const deviceCode = resp.device_code?.trim();
  const verificationUri = resp.verification_uri?.trim();
  if (pairingCode || deviceCode || verificationUri) {
    const raw = JSON.stringify({
      ...(deviceCode ? { device_code: deviceCode } : {}),
      ...(pairingCode ? { pairing_code: pairingCode } : {}),
      ...(verificationUri ? { verification_uri: verificationUri } : {}),
    });
    return {
      ...resp,
      sessionKey: resp.sessionKey?.trim() || deviceCode,
      qrcodeUrl: toQrImageUrl(raw),
      message: resp.message || "Pairing QR generated.",
    };
  }
  return null;
}

export function createLumiiHttpClient(options: LumiiHttpClientOptions): LumiiClient {
  const baseUrl = options.baseUrl.endsWith("/") ? options.baseUrl.slice(0, -1) : options.baseUrl;
  const timeoutMs = options.timeoutMs ?? 15_000;

  const baseHeaders: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (options.token?.trim()) {
    baseHeaders.Authorization = `Bearer ${options.token.trim()}`;
  }

  return {
    async startQrSession() {
      const direct = normalizeStartResponse(await requestJsonOrNull<LumiiStartQrResponse>(
        `${baseUrl}/lumii/qr/start`,
        { method: "POST", headers: baseHeaders, body: "{}" },
        timeoutMs,
      ));
      if (direct) return direct;

      const pairing = normalizeStartResponse(await requestJsonOrNull<LumiiStartQrResponse>(
        `${baseUrl}/api/lumii/openclaw/pairing`,
        { method: "POST", headers: baseHeaders, body: "{}" },
        timeoutMs,
      ));
      if (pairing) return pairing;

      throw new Error("Failed to start Lumii QR session: both /lumii/qr/start and /api/lumii/openclaw/pairing are unavailable.");
    },

    async getQrStatus(sessionKey: string) {
      return await requestJson<LumiiQrStatusResponse>(
        `${baseUrl}/lumii/qr/status?sessionKey=${encodeURIComponent(sessionKey)}`,
        { method: "GET", headers: baseHeaders },
        timeoutMs,
      );
    },

    async refreshQrSession(sessionKey: string) {
      return await requestJson<LumiiRefreshQrResponse>(
        `${baseUrl}/lumii/qr/refresh`,
        {
          method: "POST",
          headers: baseHeaders,
          body: JSON.stringify({ sessionKey }),
        },
        timeoutMs,
      );
    },

    async uploadMedia(input: LumiiUploadMediaInput) {
      // Placeholder JSON upload contract. Replace with multipart if Lumii backend requires it.
      return await requestJson<LumiiUploadMediaResponse>(
        `${baseUrl}/lumii/media/upload`,
        {
          method: "POST",
          headers: baseHeaders,
          body: JSON.stringify({
            accountId: input.accountId,
            fileName: input.fileName,
            mimeType: input.mimeType,
            data: input.bytes.toString("base64"),
          }),
        },
        timeoutMs,
      );
    },

    async sendMessage(input: LumiiSendMessageInput) {
      return await requestJson<LumiiSendMessageResponse>(
        `${baseUrl}/lumii/message/send`,
        {
          method: "POST",
          headers: baseHeaders,
          body: JSON.stringify(input),
        },
        timeoutMs,
      );
    },
  };
}


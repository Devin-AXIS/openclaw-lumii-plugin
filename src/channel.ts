import { z } from "zod";
import type { ChannelPlugin, OpenClawConfig } from "openclaw/plugin-sdk/core";
import { createLumiiHttpClient } from "./api/lumii-client.js";
import {
  DEFAULT_LUMII_BASE_URL,
  listLumiiAccountIds,
  resolveLumiiAccount,
  saveLumiiAccountState,
  type ResolvedLumiiAccount,
} from "./auth/accounts.js";
import { startLumiiLoginWithQr, waitForLumiiLogin } from "./auth/login-qr.js";
import { sendLumiiMedia } from "./messaging/send-media.js";
import { sendLumiiText } from "./messaging/send.js";
import { logger } from "./util/logger.js";

export const LumiiPluginConfigSchema = z.object({});

function buildClient(account: ResolvedLumiiAccount) {
  return createLumiiHttpClient({
    baseUrl: account.baseUrl || DEFAULT_LUMII_BASE_URL,
    token: account.token,
  });
}

async function resolveOutboundAccount(
  _cfg: OpenClawConfig,
  accountId?: string | null,
): Promise<ResolvedLumiiAccount> {
  return await resolveLumiiAccount(accountId);
}

export const lumiiPlugin: ChannelPlugin<ResolvedLumiiAccount> = {
  id: "openclaw-lumii",
  meta: {
    id: "openclaw-lumii",
    label: "Lumii",
    selectionLabel: "Lumii (QR)",
    docsPath: "/channels/openclaw-lumii",
    docsLabel: "openclaw-lumii",
    blurb: "Lumii channel with QR auth, media delivery and proactive cron support.",
    order: 78,
  },
  configSchema: {
    schema: {
      type: "object",
      additionalProperties: false,
      properties: {},
    },
  },
  capabilities: {
    chatTypes: ["direct"],
    media: true,
  },
  reload: {
    configPrefixes: ["channels.openclaw-lumii"],
  },
  config: {
    // plugin-sdk typings are stricter than runtime; keep async behavior with safe casts.
    listAccountIds: ((_: OpenClawConfig) => listLumiiAccountIds()) as unknown as ChannelPlugin<ResolvedLumiiAccount>["config"]["listAccountIds"],
    resolveAccount: ((_: OpenClawConfig, accountId?: string | null) => resolveLumiiAccount(accountId)) as unknown as ChannelPlugin<ResolvedLumiiAccount>["config"]["resolveAccount"],
    isConfigured: (account) => account.configured,
    describeAccount: (account) => ({
      accountId: account.accountId,
      name: account.name,
      enabled: account.enabled,
      configured: account.configured,
    }),
  },
  outbound: {
    deliveryMode: "direct",
    textChunkLimit: 4000,
    sendText: async (ctx) => {
      const account = await resolveOutboundAccount(ctx.cfg, ctx.accountId);
      if (!account.configured || !account.token) {
        throw new Error("Lumii account not configured. Please complete QR binding first.");
      }
      const client = buildClient(account);
      const sent = await sendLumiiText({
        client,
        accountId: account.accountId,
        to: ctx.to,
        text: ctx.text,
      });
      return { channel: "openclaw-lumii", messageId: sent.messageId };
    },
    sendMedia: async (ctx) => {
      const account = await resolveOutboundAccount(ctx.cfg, ctx.accountId);
      if (!account.configured || !account.token) {
        throw new Error("Lumii account not configured. Please complete QR binding first.");
      }
      if (!ctx.mediaUrl) {
        const client = buildClient(account);
        const sent = await sendLumiiText({
          client,
          accountId: account.accountId,
          to: ctx.to,
          text: ctx.text || "",
        });
        return { channel: "openclaw-lumii", messageId: sent.messageId };
      }
      const client = buildClient(account);
      const sent = await sendLumiiMedia({
        client,
        accountId: account.accountId,
        to: ctx.to,
        mediaUrl: ctx.mediaUrl,
        text: ctx.text,
      });
      return { channel: "openclaw-lumii", messageId: sent.messageId };
    },
  },
  status: {
    defaultRuntime: {
      accountId: "",
      lastError: null,
      lastInboundAt: null,
      lastOutboundAt: null,
    },
    collectStatusIssues: () => [],
    buildChannelSummary: ({ snapshot }) => ({
      configured: snapshot.configured ?? false,
      lastError: snapshot.lastError ?? null,
      lastInboundAt: snapshot.lastInboundAt ?? null,
      lastOutboundAt: snapshot.lastOutboundAt ?? null,
    }),
    buildAccountSnapshot: ({ account, runtime }) => ({
      ...runtime,
      accountId: account.accountId,
      name: account.name,
      enabled: account.enabled,
      configured: account.configured,
    }),
  },
  auth: {
    login: async ({ cfg, accountId, runtime }) => {
      const account = await resolveOutboundAccount(cfg, accountId);
      const client = createLumiiHttpClient({ baseUrl: account.baseUrl });

      runtime?.log?.("Starting Lumii QR login...");
      const start = await startLumiiLoginWithQr(client);
      if (!start.qrcodeUrl) {
        throw new Error(start.message || "Failed to generate Lumii QR code.");
      }

      runtime?.log?.(`Scan this Lumii QR code: ${start.qrcodeUrl}`);
      const result = await waitForLumiiLogin(
        client,
        start.sessionKey,
        8 * 60_000,
        async (qrcodeUrl) => runtime?.log?.(`Lumii QR refreshed: ${qrcodeUrl}`),
      );

      if (!result.connected || !result.accountId || !result.token) {
        throw new Error(result.message || "Lumii login failed.");
      }

      await saveLumiiAccountState({
        accountId: result.accountId,
        token: result.token,
        refreshToken: result.refreshToken,
        baseUrl: result.baseUrl,
        userId: result.userId,
      });
      runtime?.log?.(`Lumii account bound: ${result.accountId}`);
      logger.info("Lumii account login succeeded", { accountId: result.accountId });
    },
  },
};


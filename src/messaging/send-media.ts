import { readFile } from "node:fs/promises";
import path from "node:path";
import type { LumiiClient } from "../api/lumii-client.js";
import { classifyMediaKind, detectMimeByPath } from "../util/mime.js";

export async function sendLumiiMedia(params: {
  client: LumiiClient;
  accountId: string;
  to: string;
  mediaUrl: string;
  text?: string;
}): Promise<{ messageId: string }> {
  if (params.mediaUrl.startsWith("http://") || params.mediaUrl.startsWith("https://")) {
    const response = await fetch(params.mediaUrl);
    if (!response.ok) {
      throw new Error(`Failed to download remote media: ${response.status}`);
    }
    const buffer = Buffer.from(await response.arrayBuffer());
    const fileName = path.basename(new URL(params.mediaUrl).pathname) || "media.bin";
    const mimeType = response.headers.get("content-type")?.split(";")[0]?.trim() || detectMimeByPath(fileName);
    const mediaKind = classifyMediaKind(mimeType);
    const upload = await params.client.uploadMedia({
      accountId: params.accountId,
      fileName,
      mimeType,
      bytes: buffer,
    });
    const sent = await params.client.sendMessage({
      accountId: params.accountId,
      to: params.to,
      text: params.text,
      mediaId: upload.mediaId,
      mediaType: mediaKind,
    });
    return { messageId: sent.messageId };
  }

  const resolvedPath = path.isAbsolute(params.mediaUrl)
    ? params.mediaUrl
    : path.resolve(params.mediaUrl);
  const bytes = await readFile(resolvedPath);
  const fileName = path.basename(resolvedPath);
  const mimeType = detectMimeByPath(resolvedPath);
  const mediaKind = classifyMediaKind(mimeType);
  const upload = await params.client.uploadMedia({
    accountId: params.accountId,
    fileName,
    mimeType,
    bytes,
  });
  const sent = await params.client.sendMessage({
    accountId: params.accountId,
    to: params.to,
    text: params.text,
    mediaId: upload.mediaId,
    mediaType: mediaKind,
  });
  return { messageId: sent.messageId };
}


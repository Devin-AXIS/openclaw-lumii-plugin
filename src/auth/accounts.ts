import { chmod, mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const LUMII_STATE_DIR = path.join(homedir(), ".openclaw", "openclaw-lumii");
const LUMII_ACCOUNTS_DIR = path.join(LUMII_STATE_DIR, "accounts");
const LUMII_ACCOUNT_INDEX_FILE = path.join(LUMII_STATE_DIR, "accounts.json");

export type LumiiAccountState = {
  accountId: string;
  token: string;
  refreshToken?: string;
  baseUrl?: string;
  userId?: string;
  savedAt: string;
};

export type ResolvedLumiiAccount = {
  accountId: string;
  name: string;
  enabled: boolean;
  configured: boolean;
  token?: string;
  baseUrl: string;
  userId?: string;
};

export const DEFAULT_LUMII_BASE_URL = "https://api.lumii.ai";

async function readAccountIndex(): Promise<string[]> {
  try {
    const raw = await readFile(LUMII_ACCOUNT_INDEX_FILE, "utf-8");
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === "string" && value.trim().length > 0);
  } catch {
    return [];
  }
}

async function writeAccountIndex(accountIds: string[]): Promise<void> {
  await mkdir(LUMII_STATE_DIR, { recursive: true });
  await writeFile(LUMII_ACCOUNT_INDEX_FILE, JSON.stringify(accountIds, null, 2), "utf-8");
}

export async function saveLumiiAccountState(payload: Omit<LumiiAccountState, "savedAt">): Promise<string> {
  const accountId = payload.accountId.trim();
  if (!accountId) throw new Error("Lumii accountId is required");

  await mkdir(LUMII_ACCOUNTS_DIR, { recursive: true });
  const filePath = path.join(LUMII_ACCOUNTS_DIR, `${accountId}.json`);
  const next: LumiiAccountState = {
    ...payload,
    accountId,
    token: payload.token.trim(),
    savedAt: new Date().toISOString(),
  };
  await writeFile(filePath, JSON.stringify(next, null, 2), "utf-8");
  try {
    await chmod(filePath, 0o600);
  } catch {
    // best effort
  }

  const existingIds = await readAccountIndex();
  if (!existingIds.includes(accountId)) {
    await writeAccountIndex([...existingIds, accountId]);
  }

  return accountId;
}

export async function listLumiiAccountIds(): Promise<string[]> {
  return await readAccountIndex();
}

export async function loadLumiiAccount(accountId: string): Promise<LumiiAccountState | null> {
  const filePath = path.join(LUMII_ACCOUNTS_DIR, `${accountId}.json`);
  if (!existsSync(filePath)) return null;

  try {
    const raw = await readFile(filePath, "utf-8");
    const parsed = JSON.parse(raw) as LumiiAccountState;
    if (!parsed.accountId || !parsed.token) return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function resolveLumiiAccount(accountId?: string | null): Promise<ResolvedLumiiAccount> {
  const ids = await listLumiiAccountIds();
  const targetId = accountId?.trim() || ids[0] || "default";
  const saved = await loadLumiiAccount(targetId);

  return {
    accountId: targetId,
    name: targetId,
    enabled: true,
    configured: Boolean(saved?.token),
    token: saved?.token,
    baseUrl: saved?.baseUrl || DEFAULT_LUMII_BASE_URL,
    userId: saved?.userId,
  };
}


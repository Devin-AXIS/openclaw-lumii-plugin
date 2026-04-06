import { mkdir, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";

const ROOT = path.join(homedir(), ".openclaw", "openclaw-lumii");
const CONTEXT_FILE = path.join(ROOT, "context-tokens.json");

type ContextMap = Record<string, string>;

function key(accountId: string, to: string): string {
  return `${accountId}::${to}`;
}

async function readContextMap(): Promise<ContextMap> {
  if (!existsSync(CONTEXT_FILE)) return {};
  try {
    const raw = await readFile(CONTEXT_FILE, "utf-8");
    const parsed = JSON.parse(raw) as ContextMap;
    return parsed && typeof parsed === "object" ? parsed : {};
  } catch {
    return {};
  }
}

async function writeContextMap(map: ContextMap): Promise<void> {
  await mkdir(ROOT, { recursive: true });
  await writeFile(CONTEXT_FILE, JSON.stringify(map, null, 2), "utf-8");
}

export async function setContextToken(accountId: string, to: string, token: string): Promise<void> {
  const map = await readContextMap();
  map[key(accountId, to)] = token;
  await writeContextMap(map);
}

export async function getContextToken(accountId: string, to: string): Promise<string | undefined> {
  const map = await readContextMap();
  return map[key(accountId, to)];
}


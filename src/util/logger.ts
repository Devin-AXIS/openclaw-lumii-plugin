export type LumiiLogger = {
  info(message: string, meta?: Record<string, unknown>): void;
  warn(message: string, meta?: Record<string, unknown>): void;
  error(message: string, meta?: Record<string, unknown>): void;
  debug(message: string, meta?: Record<string, unknown>): void;
};

function print(level: "INFO" | "WARN" | "ERROR" | "DEBUG", message: string, meta?: Record<string, unknown>) {
  const suffix = meta ? ` ${JSON.stringify(meta)}` : "";
  // eslint-disable-next-line no-console
  console.log(`[openclaw-lumii][${level}] ${message}${suffix}`);
}

export const logger: LumiiLogger = {
  info(message, meta) {
    print("INFO", message, meta);
  },
  warn(message, meta) {
    print("WARN", message, meta);
  },
  error(message, meta) {
    print("ERROR", message, meta);
  },
  debug(message, meta) {
    print("DEBUG", message, meta);
  },
};


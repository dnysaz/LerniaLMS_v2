import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";

import { Injectable } from "@nestjs/common";

export type ServerLogSource = {
  id: string;
  name: string;
  sizeBytes: number;
  updatedAt: string;
};

export type ServerLogEntry = {
  at: string | null;
  level: string;
  message: string;
  raw: string;
};

const MAX_BYTES = 512 * 1024;
const MAX_LINE = 2000;
const MAX_SOURCES = 40;

function defaultDirs(): string[] {
  return [
    path.join(os.homedir(), ".pm2", "logs"),
    path.resolve(process.cwd(), "logs"),
    path.resolve(process.cwd(), "apps", "api", "logs"),
    "/var/log/lernia",
  ];
}

function allowedDirs(): string[] {
  const fromEnv = (process.env.SERVER_LOG_DIRS ?? "")
    .split(",")
    .map((dir) => dir.trim())
    .filter(Boolean);
  // An explicit SERVER_LOG_DIRS replaces the defaults so operators can lock
  // the endpoint to one directory.
  return (fromEnv.length ? fromEnv : defaultDirs()).map((dir) =>
    path.resolve(dir),
  );
}

function allowedFiles(): string[] {
  return (process.env.SERVER_LOG_FILES ?? "")
    .split(",")
    .map((file) => file.trim())
    .filter(Boolean)
    .map((file) => path.resolve(file));
}

function encodeId(file: string): string {
  return Buffer.from(file, "utf8").toString("base64url");
}

function decodeId(id: string): string | null {
  try {
    return Buffer.from(id, "base64url").toString("utf8");
  } catch {
    return null;
  }
}

function isAllowed(file: string): boolean {
  const resolved = path.resolve(file);
  if (allowedFiles().includes(resolved)) return true;
  return allowedDirs().some((dir) => {
    const relative = path.relative(dir, resolved);
    return (
      relative !== "" &&
      !relative.startsWith("..") &&
      !path.isAbsolute(relative)
    );
  });
}

function maskSecrets(line: string): string {
  return line
    .replace(/(bearer\s+)[A-Za-z0-9._-]{8,}/gi, "$1***")
    .replace(/("(?:password|token|secret|authorization)"\s*:\s*")[^"]*"/gi, "$1***\"");
}

function parseLine(line: string): ServerLogEntry {
  const raw = maskSecrets(line).slice(0, MAX_LINE);
  try {
    const parsed = JSON.parse(line) as Record<string, unknown>;
    if (parsed && typeof parsed === "object") {
      const levelRaw = parsed.level ?? parsed.severity;
      const level =
        typeof levelRaw === "string" ? levelRaw.toLowerCase() : "info";
      const timeRaw = parsed.timestamp ?? parsed.time ?? parsed.at;
      const at =
        typeof timeRaw === "string" && !Number.isNaN(Date.parse(timeRaw))
          ? timeRaw
          : null;

      let message = "";
      if (parsed.type === "http_request") {
        const status = Number(parsed.statusCode ?? 0);
        const ms = Number(parsed.durationMs ?? 0);
        message = `${String(parsed.method ?? "")} ${String(parsed.path ?? "")} → ${status} (${ms} ms)`;
      } else {
        const candidate = parsed.msg ?? parsed.message ?? parsed.error;
        if (typeof candidate === "string") message = candidate;
        else if (candidate != null) message = JSON.stringify(candidate);
        else message = raw;
      }

      return {
        at,
        level,
        message: maskSecrets(message).slice(0, MAX_LINE),
        raw,
      };
    }
  } catch {
    // Not JSON: keep the plain log line.
  }
  return { at: null, level: "info", message: raw, raw };
}

/** Tail the last chunk of a file without loading the whole file. */
async function readTail(file: string): Promise<string | null> {
  let handle: fs.FileHandle;
  try {
    handle = await fs.open(file, "r");
  } catch {
    return null;
  }
  try {
    const stat = await handle.stat();
    const length = Number(stat.size);
    const start = Math.max(0, length - MAX_BYTES);
    const buffer = Buffer.alloc(length - start);
    await handle.read(buffer, 0, buffer.length, start);
    const text = buffer.toString("utf8");
    if (start === 0) return text;
    // Drop the first partial line after a mid-file seek.
    const newline = text.indexOf("\n");
    return newline >= 0 ? text.slice(newline + 1) : text;
  } finally {
    await handle.close();
  }
}

@Injectable()
export class ServerLogsService {
  async sources(): Promise<ServerLogSource[]> {
    const files = new Set<string>(allowedFiles());
    for (const dir of allowedDirs()) {
      try {
        const names = await fs.readdir(dir, { withFileTypes: true });
        for (const entry of names) {
          if (!entry.isFile()) continue;
          if (!/\.(log|out|txt)$/i.test(entry.name)) continue;
          files.add(path.join(dir, entry.name));
        }
      } catch {
        // Directory missing or unreadable: skip it.
      }
    }

    const out: ServerLogSource[] = [];
    for (const file of files) {
      try {
        const stat = await fs.stat(file);
        if (!stat.isFile()) continue;
        out.push({
          id: encodeId(file),
          name: path.basename(file),
          sizeBytes: stat.size,
          updatedAt: stat.mtime.toISOString(),
        });
      } catch {
        // Unreadable file: skip it.
      }
    }
    out.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
    return out.slice(0, MAX_SOURCES);
  }

  async read(options: {
    source?: string;
    level?: string;
    q?: string;
    limit?: number;
    offset?: number;
  }): Promise<{
    items: ServerLogEntry[];
    total: number;
    limit: number;
    offset: number;
    source: string | null;
  }> {
    const limit = Math.min(Math.max(options.limit ?? 50, 1), 200);
    const offset = Math.max(options.offset ?? 0, 0);
    const level = options.level && options.level !== "all" ? options.level : null;
    const query = options.q?.trim().toLowerCase() ?? "";

    let file = options.source ? decodeId(options.source) : null;
    if (!file || !isAllowed(file)) {
      const available = await this.sources();
      const first = available[0];
      file = first ? decodeId(first.id) : null;
    }
    if (!file || !isAllowed(file)) {
      return { items: [], total: 0, limit, offset, source: null };
    }

    const text = await readTail(file);
    if (text == null) {
      return { items: [], total: 0, limit, offset, source: path.basename(file) };
    }

    let entries = text
      .split(/\r?\n/)
      .filter((line) => line.trim().length > 0)
      .map(parseLine)
      .reverse();

    if (level) {
      entries = entries.filter((entry) => entry.level === level);
    }
    if (query) {
      entries = entries.filter(
        (entry) =>
          entry.message.toLowerCase().includes(query) ||
          entry.raw.toLowerCase().includes(query),
      );
    }

    return {
      items: entries.slice(offset, offset + limit),
      total: entries.length,
      limit,
      offset,
      source: path.basename(file),
    };
  }
}

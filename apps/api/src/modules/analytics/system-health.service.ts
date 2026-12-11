import os from "node:os";
import fs from "node:fs/promises";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import tls from "node:tls";
import https from "node:https";

import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { PrismaService } from "../../prisma/prisma.service.js";

const execFileAsync = promisify(execFile);

type CpuSample = { idle: number; total: number };

function sampleCpu(): CpuSample {
  const cpus = os.cpus();
  let idle = 0;
  let total = 0;
  for (const cpu of cpus) {
    idle += cpu.times.idle;
    total += cpu.times.user + cpu.times.nice + cpu.times.sys + cpu.times.idle + cpu.times.irq;
  }
  return { idle, total };
}

async function cpuUsagePercent(intervalMs = 250): Promise<number> {
  const a = sampleCpu();
  await new Promise((r) => setTimeout(r, intervalMs));
  const b = sampleCpu();
  const idle = b.idle - a.idle;
  const total = b.total - a.total;
  if (total <= 0) return 0;
  return Math.round((1 - idle / total) * 1000) / 10;
}

async function readProcNetDev(): Promise<Array<{ iface: string; rxBytes: number; txBytes: number }>> {
  try {
    const raw = await fs.readFile("/proc/net/dev", "utf8");
    const lines = raw.split("\n").slice(2);
    const out: Array<{ iface: string; rxBytes: number; txBytes: number }> = [];
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      const [ifacePart, rest] = trimmed.split(":");
      if (!ifacePart || !rest) continue;
      const iface = ifacePart.trim();
      const parts = rest.trim().split(/\s+/).map((n) => Number(n));
      const rxBytes = parts[0] ?? 0;
      const txBytes = parts[8] ?? 0;
      out.push({ iface, rxBytes, txBytes });
    }
    return out;
  } catch {
    return [];
  }
}

async function getDisk(): Promise<{
  path: string;
  totalBytes: number;
  usedBytes: number;
  freeBytes: number;
  usedPercent: number;
} | null> {
  try {
    const { stdout } = await execFileAsync("df", ["-kP", "/"], { timeout: 3000 });
    const lines = stdout.trim().split("\n");
    const row = lines[lines.length - 1];
    const parts = row.trim().split(/\s+/);
    const totalKb = Number(parts[1] ?? 0);
    const usedKb = Number(parts[2] ?? 0);
    const availKb = Number(parts[3] ?? 0);
    const pct = Number(String(parts[4] ?? "0").replace("%", ""));
    return {
      path: String(parts[5] ?? "/"),
      totalBytes: totalKb * 1024,
      usedBytes: usedKb * 1024,
      freeBytes: availKb * 1024,
      usedPercent: Number.isFinite(pct) ? pct : 0,
    };
  } catch {
    return null;
  }
}

async function getOpenPorts(): Promise<Array<{ proto: string; address: string; port: number; process: string | null }>> {
  try {
    const { stdout } = await execFileAsync("ss", ["-lntupH"], { timeout: 3000 });
    const lines = stdout.trim().split("\n").filter(Boolean);
    const rows: Array<{ proto: string; address: string; port: number; process: string | null }> = [];
    for (const line of lines) {
      const t = line.trim();
      const parts = t.split(/\s+/);
      const proto = parts[0] ?? "";
      if (!["tcp", "udp"].includes(proto)) continue;
      const local = parts[4] ?? "";
      const idx = local.lastIndexOf(":");
      if (idx < 0) continue;
      const address = local.slice(0, idx).replace(/^\[|\]$/g, "") || "0.0.0.0";
      const port = Number(local.slice(idx + 1));
      if (!Number.isFinite(port)) continue;
      const procMatch = t.match(/users:\(\("([^"]+)"/);
      rows.push({ proto, address, port, process: procMatch?.[1] ?? null });
    }
    const seen = new Set<string>();
    const deduped = rows.filter((r) => {
      const k = `${r.proto}|${r.address}|${r.port}|${r.process ?? ""}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
    deduped.sort((a, b) => a.port - b.port || a.proto.localeCompare(b.proto));
    return deduped.slice(0, 60);
  } catch {
    return [];
  }
}

async function getSslInfo(domain: string): Promise<{
  domain: string; active: boolean; issuer: string | null; subject: string | null;
  validFrom: string | null; validTo: string | null; daysRemaining: number | null;
  authorized: boolean; authorizationError: string | null; error: string | null;
}> {
  return await new Promise((resolve) => {
    const socket = tls.connect(
      { host: domain, port: 443, servername: domain, timeout: 4000, rejectUnauthorized: false },
      () => {
        try {
          const cert = socket.getPeerCertificate();
          const validTo = cert.valid_to ? new Date(cert.valid_to) : null;
          const validFrom = cert.valid_from ? new Date(cert.valid_from) : null;
          const daysRemaining = validTo ? Math.floor((validTo.getTime() - Date.now()) / 86400000) : null;
          const issuerObj = (cert as any).issuer;
          const subjectObj = (cert as any).subject;
          const issuer = issuerObj ? (issuerObj.O || issuerObj.CN || null) : null;
          const subject = subjectObj ? (subjectObj.CN || subjectObj.O || null) : null;
          resolve({
            domain,
            active: !!cert && Object.keys(cert).length > 0,
            issuer,
            subject,
            validFrom: validFrom && !Number.isNaN(validFrom.getTime()) ? validFrom.toISOString() : null,
            validTo: validTo && !Number.isNaN(validTo.getTime()) ? validTo.toISOString() : null,
            daysRemaining,
            authorized: socket.authorized,
            authorizationError: socket.authorized ? null : (socket.authorizationError ? String(socket.authorizationError) : null),
            error: null,
          });
        } catch (e: any) {
          resolve({ domain, active: false, issuer: null, subject: null, validFrom: null, validTo: null, daysRemaining: null, authorized: false, authorizationError: null, error: e?.message ?? "ssl_error" });
        } finally {
          socket.end();
        }
      },
    );
    socket.on("timeout", () => {
      socket.destroy();
      resolve({ domain, active: false, issuer: null, subject: null, validFrom: null, validTo: null, daysRemaining: null, authorized: false, authorizationError: null, error: "timeout" });
    });
    socket.on("error", (e: any) => {
      resolve({ domain, active: false, issuer: null, subject: null, validFrom: null, validTo: null, daysRemaining: null, authorized: false, authorizationError: null, error: e?.message ?? "connect_error" });
    });
  });
}

async function fetchJson(url: string, timeoutMs = 4000): Promise<any | null> {
  return await new Promise((resolve) => {
    const req = https.get(url, { timeout: timeoutMs, headers: { "User-Agent": "LerniaLMS-Health/1.0" } }, (res) => {
      let data = "";
      res.on("data", (c) => { data += c; if (data.length > 30000) res.destroy(); });
      res.on("end", () => { try { resolve(JSON.parse(data)); } catch { resolve(null); } });
    });
    req.on("timeout", () => { req.destroy(); resolve(null); });
    req.on("error", () => resolve(null));
  });
}

async function fetchText(url: string, timeoutMs = 4000): Promise<string | null> {
  return await new Promise((resolve) => {
    const req = https.get(url, { timeout: timeoutMs, headers: { "User-Agent": "LerniaLMS-Health/1.0" } }, (res) => {
      let data = "";
      res.on("data", (c) => { data += c; if (data.length > 30000) res.destroy(); });
      res.on("end", () => resolve(data));
    });
    req.on("timeout", () => { req.destroy(); resolve(null); });
    req.on("error", () => resolve(null));
  });
}

@Injectable()
export class SystemHealthService {
  private lastNetSample: { at: number; ifaces: Array<{ iface: string; rxBytes: number; txBytes: number }> } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  async getSnapshot() {
    const now = new Date();
    const [cpuPercent, disk, net, ports, db, ssl, cloudflare, ipInfo] = await Promise.all([
      cpuUsagePercent(250),
      getDisk(),
      this.getNetwork(),
      getOpenPorts(),
      this.getDbInfo(),
      this.getSsl(),
      this.getCloudflare(),
      this.getIpInfo(),
    ]);

    const memTotal = os.totalmem();
    const memFree = os.freemem();
    const memUsed = Math.max(0, memTotal - memFree);

    return {
      timestamp: now.toISOString(),
      server: {
        hostname: os.hostname(),
        platform: os.platform(),
        arch: os.arch(),
        release: os.release(),
        nodeVersion: process.version,
        uptimeSeconds: Math.floor(os.uptime()),
        processUptimeSeconds: Math.floor(process.uptime()),
        pid: process.pid,
      },
      cpu: {
        model: os.cpus()[0]?.model ?? "unknown",
        cores: os.cpus().length,
        speedMHz: os.cpus()[0]?.speed ?? null,
        loadAvg: os.loadavg().map((n) => Math.round(n * 100) / 100),
        usagePercent: cpuPercent,
      },
      memory: {
        totalBytes: memTotal,
        usedBytes: memUsed,
        freeBytes: memFree,
        usedPercent: memTotal > 0 ? Math.round((memUsed / memTotal) * 1000) / 10 : 0,
      },
      disk,
      network: net,
      ports,
      database: db,
      ssl,
      cloudflare,
      ip: ipInfo,
      env: {
        nodeEnv: process.env.NODE_ENV ?? "development",
        port: process.env.PORT ?? null,
      },
    };
  }

  private async getNetwork() {
    const now = Date.now();
    const ifaces = await readProcNetDev();
    let rxPerSec = 0;
    let txPerSec = 0;
    if (this.lastNetSample) {
      const dt = Math.max(1, (now - this.lastNetSample.at) / 1000);
      const prev = new Map(this.lastNetSample.ifaces.map((i) => [i.iface, i]));
      for (const cur of ifaces) {
        const p = prev.get(cur.iface);
        if (!p) continue;
        if (cur.rxBytes >= p.rxBytes) rxPerSec += (cur.rxBytes - p.rxBytes) / dt;
        if (cur.txBytes >= p.txBytes) txPerSec += (cur.txBytes - p.txBytes) / dt;
      }
    }
    this.lastNetSample = { at: now, ifaces };

    const ifaceSummary = os.networkInterfaces();
    const addresses = Object.entries(ifaceSummary).flatMap(([name, list]) =>
      (list ?? []).filter((a) => !a.internal).map((a) => ({
        iface: name,
        address: a.address,
        family: a.family,
        mac: a.mac,
      })),
    );

    const totals = ifaces.reduce(
      (acc, i) => {
        if (i.iface === "lo") return acc;
        acc.rxBytes += i.rxBytes;
        acc.txBytes += i.txBytes;
        return acc;
      },
      { rxBytes: 0, txBytes: 0 },
    );

    return {
      rxBytesPerSec: Math.round(rxPerSec),
      txBytesPerSec: Math.round(txPerSec),
      totalRxBytes: totals.rxBytes,
      totalTxBytes: totals.txBytes,
      interfaces: addresses,
    };
  }

  private async getDbInfo() {
    try {
      const [versionRow, sizeRow, connRow, dbRow] = await Promise.all([
        this.prisma.$queryRawUnsafe<any[]>(`SELECT version()`),
        this.prisma.$queryRawUnsafe<any[]>(`SELECT pg_database_size(current_database())::bigint as size`),
        this.prisma.$queryRawUnsafe<any[]>(
          `SELECT count(*)::int as total,
                  count(*) FILTER (WHERE state = 'active')::int as active,
                  count(*) FILTER (WHERE state = 'idle')::int as idle
           FROM pg_stat_activity WHERE datname = current_database()`,
        ),
        this.prisma.$queryRawUnsafe<any[]>(`SELECT current_database() as name`),
      ]);
      const version = String(versionRow?.[0]?.version ?? "");
      const shortVersion = version.split(" ").slice(0, 2).join(" ");
      return {
        connected: true,
        name: String(dbRow?.[0]?.name ?? ""),
        version: shortVersion || version || null,
        sizeBytes: Number(sizeRow?.[0]?.size ?? 0),
        connections: {
          total: Number(connRow?.[0]?.total ?? 0),
          active: Number(connRow?.[0]?.active ?? 0),
          idle: Number(connRow?.[0]?.idle ?? 0),
        },
        error: null,
      };
    } catch (e: any) {
      return { connected: false, name: null, version: null, sizeBytes: null, connections: null, error: e?.message ?? "db_error" };
    }
  }

  private async getSsl() {
    const domain = (this.config.get<string>("APP_DOMAIN") || "lernialms.com").trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "");
    const primary = await getSslInfo(domain || "lernialms.com");
    return { primary };
  }

  private async getCloudflare() {
    try {
      const text = await fetchText("https://www.cloudflare.com/cdn-cgi/trace", 4000);
      if (!text) return { connected: false, trace: null, error: "unreachable" };
      const trace: Record<string, string> = {};
      for (const line of text.split("\n")) {
        const idx = line.indexOf("=");
        if (idx > 0) trace[line.slice(0, idx).trim()] = line.slice(idx + 1).trim();
      }
      return {
        connected: true,
        trace: {
          ip: trace.ip ?? null,
          colo: trace.colo ?? null,
          loc: trace.loc ?? null,
          http: trace.http ?? null,
          tls: trace.tls ?? null,
          warp: trace.warp ?? null,
          gateway: trace.gateway ?? null,
        },
        error: null,
      };
    } catch (e: any) {
      return { connected: false, trace: null, error: e?.message ?? "error" };
    }
  }

  private async getIpInfo() {
    const data = await fetchJson("https://ipinfo.io/json", 4000);
    if (!data) return null;
    return {
      ip: data.ip ?? null,
      hostname: data.hostname ?? null,
      city: data.city ?? null,
      region: data.region ?? null,
      country: data.country ?? null,
      loc: data.loc ?? null,
      org: data.org ?? null,
      postal: data.postal ?? null,
      timezone: data.timezone ?? null,
    };
  }
}

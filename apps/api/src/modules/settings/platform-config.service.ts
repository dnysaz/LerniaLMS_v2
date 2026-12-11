import { Injectable, Logger } from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service.js";

const CACHE_MS = 30_000;

/**
 * Reads platform settings (`platformSetting` rows) for runtime behaviour.
 *
 * Values are cached briefly because they are consulted on hot paths such as
 * every request (rate limiting) and every login (lockout threshold). Any write
 * through SettingsService invalidates the cache, so a saved change applies on
 * the next request.
 */
@Injectable()
export class PlatformConfigService {
  private readonly logger = new Logger(PlatformConfigService.name);
  private cache: { at: number; values: Record<string, string> } | null = null;
  private pending: Promise<Record<string, string>> | null = null;

  constructor(private readonly prisma: PrismaService) {}

  invalidate(): void {
    this.cache = null;
  }

  private async load(): Promise<Record<string, string>> {
    if (this.cache && Date.now() - this.cache.at < CACHE_MS) {
      return this.cache.values;
    }

    if (!this.pending) {
      this.pending = this.prisma.platformSetting
        .findMany({ select: { key: true, value: true } })
        .then((rows) => {
          const values = Object.fromEntries(
            rows.map((row) => [row.key, row.value]),
          );
          this.cache = { at: Date.now(), values };
          return values;
        })
        .catch((error: Error) => {
          this.logger.warn(
            `platform_settings_unavailable: ${error.message}`,
          );
          return this.cache?.values ?? {};
        })
        .finally(() => {
          this.pending = null;
        });
    }

    return this.pending;
  }

  async get(key: string, fallback = ""): Promise<string> {
    const values = await this.load();
    return values[key] ?? fallback;
  }

  async getBoolean(key: string, fallback = false): Promise<boolean> {
    const raw = (await this.load())[key];
    if (raw === undefined || raw === "") return fallback;
    return raw === "true" || raw === "1";
  }

  async getNumber(key: string, fallback: number): Promise<number> {
    const parsed = Number((await this.load())[key]);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  }
}

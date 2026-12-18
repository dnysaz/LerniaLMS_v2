import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../../common/decorators/public.decorator.js";
import { PrismaService } from "../../prisma/prisma.service.js";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: "API status and database connection" })
  async check() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException("Database is unreachable");
    }

    return this.body();
  }

  /** Liveness: the process is up. Never touches the database. */
  @Public()
  @Get("live")
  @Throttle({ default: { limit: 60, ttl: 60_000 } })
  @ApiOperation({ summary: "Liveness probe" })
  live() {
    return { status: "ok" };
  }

  /** Readiness: the API can serve traffic (database reachable). */
  @Public()
  @Get("ready")
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({ summary: "Readiness probe" })
  async ready() {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
    } catch {
      throw new ServiceUnavailableException("Database is unreachable");
    }

    return { status: "ready" };
  }

  private body() {
    // Keep the public health payload minimal: service name, uptime, and
    // timestamps are unnecessary fingerprinting data for anonymous callers.
    return { status: "ok" };
  }
}

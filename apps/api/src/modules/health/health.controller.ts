import { Controller, Get, ServiceUnavailableException } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";

import { Public } from "../../common/decorators/public.decorator.js";
import { PrismaService } from "../../prisma/prisma.service.js";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Public()
  @Get()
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
  @ApiOperation({ summary: "Liveness probe" })
  live() {
    return { status: "ok", uptime: Math.round(process.uptime()) };
  }

  /** Readiness: the API can serve traffic (database reachable). */
  @Public()
  @Get("ready")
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
    return {
      status: "ok",
      service: "lernialms-api",
      uptime: Math.round(process.uptime()),
      timestamp: new Date().toISOString(),
    };
  }
}

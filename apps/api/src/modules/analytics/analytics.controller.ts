import { Controller, Get, Query } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { getRecentRequestTraces } from "../../common/request-trace.js";
import { AnalyticsService } from "./analytics.service.js";
import { ServerLogsService } from "./server-logs.service.js";
import { SystemHealthService } from "./system-health.service.js";

@ApiTags("analytics")
@ApiBearerAuth()
@Controller("analytics")
export class AnalyticsController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly systemHealth: SystemHealthService,
    private readonly serverLogs: ServerLogsService,
  ) {}

  @Get("overview")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Analytics overview" })
  @ApiOkResponse({ description: "Overview stats" })
  overview(@CurrentUser() actor: AuthenticatedUser) {
    return this.analytics.overview(actor);
  }

  @Get("platform")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Platform analytics" })
  @ApiOkResponse({ description: "Platform-wide analytics" })
  platform(@CurrentUser() actor: AuthenticatedUser) {
    return this.analytics.platform(actor);
  }

  @Get("system-health")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Detailed server/system health snapshot (superadmin only)" })
  @ApiOkResponse({ description: "System health snapshot" })
  systemHealthSnapshot() {
    return this.systemHealth.getSnapshot();
  }

  @Get("server-logs/sources")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Server log files available on this host (superadmin only)" })
  @ApiOkResponse({ description: "Log sources" })
  serverLogSources() {
    return this.serverLogs.sources();
  }

  @Get("server-logs")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Tail a server log file (superadmin only, paginated)" })
  @ApiOkResponse({ description: "Log entries, newest first" })
  serverLogEntries(
    @Query("source") source?: string,
    @Query("level") level?: string,
    @Query("q") q?: string,
    @Query("limit") limit?: string,
    @Query("offset") offset?: string,
  ) {
    return this.serverLogs.read({
      source,
      level,
      q,
      limit: limit ? Number(limit) : 50,
      offset: offset ? Number(offset) : 0,
    });
  }

  @Get("visitors")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Recent API visitors/requests (superadmin only, in-memory, paginated)" })
  @ApiOkResponse({ description: "Recent request traces" })
  visitors(@Query("limit") limit?: string, @Query("offset") offset?: string) {
    const parsedLimit = limit ? Number(limit) : 50;
    const parsedOffset = offset ? Number(offset) : 0;
    return getRecentRequestTraces(
      Number.isFinite(parsedLimit) ? parsedLimit : 50,
      Number.isFinite(parsedOffset) ? parsedOffset : 0,
    );
  }
}

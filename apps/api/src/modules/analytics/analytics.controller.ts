import { Controller, Get } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { AnalyticsService } from "./analytics.service.js";
import { SystemHealthService } from "./system-health.service.js";

@ApiTags("analytics")
@ApiBearerAuth()
@Controller("analytics")
export class AnalyticsController {
  constructor(
    private readonly analytics: AnalyticsService,
    private readonly systemHealth: SystemHealthService,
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
}

import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { AuditService } from "./audit.service.js";
import { QueryAuditDto } from "./dto/query-audit.dto.js";

@ApiTags("audit")
@ApiBearerAuth()
@Controller("audit")
export class AuditController {
  constructor(private readonly audit: AuditService) {}

  @Get()
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "List audit logs within scope" })
  list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: QueryAuditDto,
  ) {
    // School admins only see their own school's logs, and only actions
    // performed by admins; superadmins may filter by school and see all.
    const isSuperadmin = actor.role === "SUPERADMIN";
    const schoolIdResolved =
      isSuperadmin && query.schoolId
        ? query.schoolId
        : actor.schoolId ?? undefined;
    const limit = query.limit ?? 50;
    const offset = query.offset ?? 0;
    return this.audit.list(schoolIdResolved, {
      adminOnly: actor.role === "ADMIN",
      // Platform-wide feed: every school plus platform-level entries.
      all: isSuperadmin && !query.schoolId && query.scope === "all",
      limit,
      offset,
    });
  }
}

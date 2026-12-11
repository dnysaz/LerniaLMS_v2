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
    const schoolIdResolved =
      actor.role === "SUPERADMIN" && query.schoolId
        ? query.schoolId
        : actor.schoolId ?? undefined;
    return this.audit.list(schoolIdResolved, 200, {
      adminOnly: actor.role === "ADMIN",
    });
  }
}

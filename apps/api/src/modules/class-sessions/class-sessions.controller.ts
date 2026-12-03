import { Body, Controller, Delete, Param, Put } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { ClassSessionsService } from "./class-sessions.service.js";
import { UpsertClassSessionDto } from "./dto/upsert-class-session.dto.js";

@ApiTags("class-sessions")
@ApiBearerAuth()
@Controller("class-sessions")
export class ClassSessionsController {
  constructor(private readonly sessions: ClassSessionsService) {}

  @Put()
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Create or update a class daily activity" })
  @ApiCreatedResponse({ description: "Class session saved" })
  upsert(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpsertClassSessionDto,
  ) {
    return this.sessions.upsert(actor, dto);
  }

  @Delete(":id")
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Delete a class daily activity" })
  @ApiOkResponse({ description: "Class session deleted" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.sessions.remove(actor, id);
  }
}

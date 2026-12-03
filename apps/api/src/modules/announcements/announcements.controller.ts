import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  Query,
} from "@nestjs/common";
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
import { CreateAnnouncementDto } from "./dto/create-announcement.dto.js";
import { QueryAnnouncementsDto } from "./dto/query-announcements.dto.js";
import { AnnouncementsService } from "./announcements.service.js";

@ApiTags("announcements")
@ApiBearerAuth()
@Controller("announcements")
export class AnnouncementsController {
  constructor(private readonly announcements: AnnouncementsService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List announcements within scope" })
  list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: QueryAnnouncementsDto,
  ) {
    return this.announcements.list(actor, query);
  }

  @Post()
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Create an announcement" })
  @ApiCreatedResponse({ description: "Announcement created" })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateAnnouncementDto,
  ) {
    return this.announcements.create(actor, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Delete an announcement" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.announcements.remove(actor, id);
  }
}

import { Body, Controller, Get, Post } from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { UpsertSettingDto } from "./dto/upsert-setting.dto.js";
import { SettingsService } from "./settings.service.js";

@ApiTags("settings")
@ApiBearerAuth()
@Controller("settings")
export class SettingsController {
  constructor(private readonly settings: SettingsService) {}

  @Get()
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "List school settings" })
  list(@CurrentUser() actor: AuthenticatedUser) {
    return this.settings.list(actor);
  }

  @Post()
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Upsert a school setting" })
  @ApiCreatedResponse({ description: "Setting saved" })
  upsert(@CurrentUser() actor: AuthenticatedUser, @Body() dto: UpsertSettingDto) {
    return this.settings.upsert(actor, dto);
  }

  @Get("public")
  @Public()
  @ApiOperation({ summary: "Public platform settings (maintenance notice)" })
  @ApiOkResponse({ description: "Public platform settings" })
  publicPlatform() {
    return this.settings.listPublicPlatform();
  }

  @Get("platform")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "List platform settings (superadmin)" })
  listPlatform(@CurrentUser() actor: AuthenticatedUser) {
    return this.settings.listPlatform(actor);
  }

  @Post("platform")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Upsert a platform setting (superadmin)" })
  @ApiCreatedResponse({ description: "Setting saved" })
  upsertPlatform(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpsertSettingDto,
  ) {
    return this.settings.upsertPlatform(actor, dto);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import { CsrfGuard } from "../../common/guards/csrf.guard.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { QuerySchoolsDto } from "./dto/query-schools.dto.js";
import { UpdateSchoolDto } from "./dto/update-school.dto.js";
import { SchoolsService } from "./schools.service.js";

@ApiTags("schools")
@ApiBearerAuth()
@Controller("schools")
export class SchoolsController {
  constructor(private readonly schools: SchoolsService) {}

  @Get("me")
  @ApiOperation({ summary: "Schools for the currently signed-in user" })
  current(@CurrentUser() actor: AuthenticatedUser) {
    return this.schools.current(actor);
  }

  @Patch("me")
  @Roles("ADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Update school name" })
  @ApiOkResponse({ description: "School data after update" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateSchoolDto,
  ) {
    return this.schools.update(actor, dto);
  }

  @Get()
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "List all schools (superadmin)" })
  list(@Query() query: QuerySchoolsDto) {
    return this.schools.list(query);
  }

  @Get(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "School details (superadmin)" })
  @ApiOkResponse({ description: "School profile, plan, and admin contacts" })
  detail(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.schools.detail(actor, id);
  }

  @Patch(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Rename a school (superadmin)" })
  @ApiOkResponse({ description: "School updated" })
  rename(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateSchoolDto,
  ) {
    return this.schools.rename(actor, id, dto);
  }

  @Delete(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Delete a school (superadmin)" })
  @ApiOkResponse({ description: "School deleted" })
  remove(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.schools.remove(actor, id);
  }
}

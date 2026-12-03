import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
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
import { Public } from "../../common/decorators/public.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CreatePlanDto } from "./dto/create-plan.dto.js";
import { PlansService } from "./plans.service.js";

@ApiTags("plans")
@ApiBearerAuth()
@Controller("plans")
export class PlansController {
  constructor(private readonly plans: PlansService) {}

  @Get()
  @Public()
  @ApiOperation({ summary: "List plans" })
  list(@Query("public") isPublic?: string) {
    return this.plans.list(isPublic === "true");
  }

  @Post()
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Create a plan" })
  @ApiCreatedResponse({ description: "Plan created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreatePlanDto) {
    return this.plans.create(actor, dto);
  }

  @Patch(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Update a plan (edit price, cycle, tax, discount)" })
  @ApiOkResponse({ description: "Plan updated" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: Partial<CreatePlanDto>,
  ) {
    return this.plans.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles("SUPERADMIN")
  @ApiOperation({ summary: "Delete a plan" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.plans.remove(actor, id);
  }
}
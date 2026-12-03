import {
  Body,
  Controller,
  Get,
  Patch,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { UpdateSubscriptionDto } from "./dto/update-subscription.dto.js";
import { SubscriptionsService } from "./subscriptions.service.js";

@ApiTags("subscriptions")
@ApiBearerAuth()
@Controller("subscriptions")
export class SubscriptionsController {
  constructor(private readonly subscriptions: SubscriptionsService) {}

  @Get("me")
  @ApiOperation({ summary: "Current school subscription" })
  current(@CurrentUser() actor: AuthenticatedUser) {
    return this.subscriptions.current(actor);
  }

  @Patch("me")
  @Roles("ADMIN")
  @ApiOperation({ summary: "Update school subscription" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: UpdateSubscriptionDto,
  ) {
    return this.subscriptions.update(actor, dto);
  }
}

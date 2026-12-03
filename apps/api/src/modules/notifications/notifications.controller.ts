import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { NotificationsService } from "./notifications.service.js";

@ApiTags("notifications")
@ApiBearerAuth()
@Controller("notifications")
export class NotificationsController {
  constructor(private readonly service: NotificationsService) {}

  @Get()
  list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query("unreadOnly") unreadOnly?: string,
    @Query("limit") limit?: string,
    @Query("page") page?: string,
  ) {
    return this.service.list(actor, {
      unreadOnly: unreadOnly === "true",
      limit: limit ? Number(limit) : undefined,
      page: page ? Number(page) : undefined,
    });
  }

  @Get("unread-count")
  unreadCount(@CurrentUser() actor: AuthenticatedUser) {
    return this.service.unreadCount(actor);
  }

  @Post("read-all")
  markAllRead(@CurrentUser() actor: AuthenticatedUser) {
    return this.service.markAllRead(actor);
  }

  @Patch(":id/read")
  markRead(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.service.markRead(actor, id);
  }

  @Delete(":id")
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.service.remove(actor, id);
  }
}

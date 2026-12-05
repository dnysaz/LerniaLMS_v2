import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { SearchService } from "./search.service.js";

@ApiTags("search")
@ApiBearerAuth()
@Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
@Controller("search")
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get()
  search(@CurrentUser() actor: AuthenticatedUser, @Query("q") q?: string) {
    return this.service.search(actor, q ?? "");
  }
}

import { Controller, Get, Query } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { SearchService } from "./search.service.js";
import { SearchQueryDto } from "./dto/search-query.dto.js";

@ApiTags("search")
@ApiBearerAuth()
@Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
@Controller("search")
export class SearchController {
  constructor(private readonly service: SearchService) {}

  @Get()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  search(@CurrentUser() actor: AuthenticatedUser, @Query() query: SearchQueryDto) {
    return this.service.search(actor, query.q ?? "");
  }
}

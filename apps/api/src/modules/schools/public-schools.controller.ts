import { Controller, Get, Param, Query } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiQuery, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { Public } from "../../common/decorators/public.decorator.js";
import { SchoolsService } from "./schools.service.js";
import { QuerySlugAvailabilityDto } from "./dto/query-slug-availability.dto.js";

@ApiTags("public-schools")
@Controller("public/schools")
export class PublicSchoolsController {
  constructor(private readonly schools: SchoolsService) {}

  @Public()
  @Get("slug-availability")
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: "Preview the unique school subdomain for a school name",
  })
  @ApiQuery({ name: "name", required: false, example: "SMA Nusantara" })
  @ApiQuery({
    name: "slug",
    required: false,
    description: "Exact subdomain to check (edit flow)",
    example: "sma-nusantara",
  })
  @ApiQuery({
    name: "schoolId",
    required: false,
    description: "School that owns the slug being edited, if any",
  })
  @ApiOkResponse({
    description: "Base slug, currently assignable slug, and exact-match availability",
  })
  slugAvailability(@Query() query: QuerySlugAvailabilityDto) {
    return this.schools.slugAvailability(query.name ?? "", {
      slug: query.slug,
      excludeSchoolId: query.schoolId,
    });
  }

  @Public()
  @Get("by-id/:id")
  @ApiOperation({ summary: "Public school slug lookup by stable school id" })
  @ApiOkResponse({ description: "School id, current slug, and name" })
  byId(@Param("id") id: string) {
    return this.schools.publicById(id);
  }

  @Public()
  @Get(":slug")
  @ApiOperation({ summary: "Public school profile for the tenant landing page" })
  @ApiOkResponse({ description: "School branding and contact information" })
  profile(@Param("slug") slug: string) {
    return this.schools.publicBySlug(slug);
  }
}
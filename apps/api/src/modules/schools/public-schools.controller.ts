import { Controller, Get, Param } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";

import { Public } from "../../common/decorators/public.decorator.js";
import { SchoolsService } from "./schools.service.js";

@ApiTags("public-schools")
@Controller("public/schools")
export class PublicSchoolsController {
  constructor(private readonly schools: SchoolsService) {}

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
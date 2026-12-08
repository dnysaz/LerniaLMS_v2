import {
  Controller,
  Get,
  Header,
  Param,
  Res,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";
import type { Response } from "express";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Public } from "../../common/decorators/public.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CertificatesService } from "./certificates.service.js";

@ApiTags("certificates")
@ApiBearerAuth()
@Controller("certificates")
export class CertificatesController {
  constructor(private readonly certificates: CertificatesService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List certificates within scope" })
  list(@CurrentUser() actor: AuthenticatedUser) {
    return this.certificates.list(actor);
  }

  @Get("verify/:serial")
  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @Header("Cache-Control", "no-store")
  @ApiOperation({ summary: "Verify a certificate by serial (public)" })
  verify(@Param("serial") serial: string) {
    return this.certificates.verify(serial);
  }

  @Get(":id")
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "Get a certificate" })
  @ApiOkResponse({ description: "Certificate detail" })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.certificates.findOne(actor, id);
  }

  @Get(":id/download")
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "Download the certificate PDF" })
  download(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Res() response: Response,
  ) {
    return this.certificates.download(actor, id, response);
  }
}

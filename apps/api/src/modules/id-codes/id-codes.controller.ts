import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Param,
  Post,
  Put,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { UpdateIdPatternDto } from "./dto/update-id-pattern.dto.js";
import { assertSchool, IdCodeService, type IdCodeRole } from "./id-codes.service.js";

function readRole(value: string): IdCodeRole {
  if (value === "student" || value === "teacher") return value;
  throw new BadRequestException("Role must be student or teacher");
}

@ApiTags("id-codes")
@ApiBearerAuth()
@Controller("id-codes")
export class IdCodesController {
  constructor(private readonly idCodes: IdCodeService) {}

  @Get()
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Read the school ID patterns" })
  @ApiOkResponse({ description: "Student and teacher ID patterns" })
  patterns(@CurrentUser() actor: AuthenticatedUser) {
    return this.idCodes.getPatterns(assertSchool(actor));
  }

  @Put(":role")
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Save the ID pattern of one role" })
  savePattern(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("role") role: string,
    @Body() dto: UpdateIdPatternDto,
  ) {
    return this.idCodes.setPattern(
      assertSchool(actor),
      readRole(role),
      dto.pattern ?? null,
    );
  }

  @Post(":role/apply")
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Rewrite the IDs of existing accounts" })
  apply(@CurrentUser() actor: AuthenticatedUser, @Param("role") role: string) {
    const schoolId = assertSchool(actor);
    const target = readRole(role);
    return target === "student"
      ? this.idCodes.applyStudentPattern(schoolId)
      : this.idCodes.applyTeacherPattern(schoolId);
  }
}

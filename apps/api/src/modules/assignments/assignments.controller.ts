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
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CreateAssignmentDto } from "./dto/create-assignment.dto.js";
import { UpdateAssignmentDto } from "./dto/update-assignment.dto.js";
import { QueryAssignmentsDto } from "./dto/query-assignments.dto.js";
import { AssignmentsService } from "./assignments.service.js";

@ApiTags("assignments")
@ApiBearerAuth()
@Controller("assignments")
export class AssignmentsController {
  constructor(private readonly assignments: AssignmentsService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List assignments" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryAssignmentsDto) {
    return this.assignments.list(actor, query.courseId);
  }

  @Post()
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Create an assignment" })
  @ApiCreatedResponse({ description: "Assignment created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateAssignmentDto) {
    return this.assignments.create(actor, dto);
  }

  @Patch(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Update an assignment" })
  @ApiOkResponse({ description: "Assignment updated" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateAssignmentDto,
  ) {
    return this.assignments.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Delete an assignment" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.assignments.remove(actor, id);
  }
}

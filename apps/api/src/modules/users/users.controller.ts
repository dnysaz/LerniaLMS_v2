import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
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
import { CsrfGuard } from "../../common/guards/csrf.guard.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { AssignClassDto } from "./dto/assign-class.dto.js";
import { BulkCreateStudentsResponseDto } from "./dto/bulk-create-students-response.dto.js";
import { BulkCreateStudentsDto } from "./dto/bulk-create-students.dto.js";
import { CreateStudentDto } from "./dto/create-student.dto.js";
import { CreateTeacherDto } from "./dto/create-teacher.dto.js";
import { CreateUserResponseDto } from "./dto/create-user-response.dto.js";
import { CreateUserDto } from "./dto/create-user.dto.js";
import { QueryUsersDto } from "./dto/query-users.dto.js";
import { UpdateUserDto } from "./dto/update-user.dto.js";
import { UsersService } from "./users.service.js";

@ApiTags("users")
@ApiBearerAuth()
@Controller("users")
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "List users within school scope" })
  list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: QueryUsersDto,
  ) {
    return this.users.list(actor, query);
  }

  @Get("email-status")
  @Roles("ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Check whether credential emails can be delivered" })
  emailStatus() {
    return this.users.emailStatus();
  }

  @Get(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Get a user profile by id" })
  @ApiOkResponse({ description: "User profile" })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.users.findOne(actor, id);
  }

  @Post()
  @Roles("ADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Create an account (school admin only)" })
  @ApiCreatedResponse({ type: CreateUserResponseDto })
  create(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateUserDto,
  ) {
    return this.users.create(actor, dto);
  }

  @Post("students")
  @Roles("ADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Create a single student account" })
  @ApiCreatedResponse({ type: CreateUserResponseDto })
  createStudent(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateStudentDto,
  ) {
    return this.users.createStudent(actor, dto);
  }

  @Post("students/bulk")
  @Roles("ADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Create student accounts in bulk" })
  @ApiCreatedResponse({ type: BulkCreateStudentsResponseDto })
  createStudentsBulk(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: BulkCreateStudentsDto,
  ) {
    return this.users.createStudentsBulk(actor, dto);
  }

  @Post("teachers")
  @Roles("ADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Create a teacher account" })
  @ApiCreatedResponse({ type: CreateUserResponseDto })
  createTeacher(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: CreateTeacherDto,
  ) {
    return this.users.createTeacher(actor, dto);
  }

  @Patch(":id")
  @Roles("ADMIN", "SUPERADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Update user name or status" })
  @ApiOkResponse({ description: "User profile after update" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateUserDto,
  ) {
    return this.users.update(actor, id, dto);
  }

  @Patch(":id/class")
  @Roles("ADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Assign a student to a class" })
  @ApiOkResponse({ description: "Updated student profile" })
  assignClass(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: AssignClassDto,
  ) {
    return this.users.assignStudentClass(actor, id, dto.classId ?? null);
  }

  @Post(":id/reset-password")
  @Roles("ADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({
    summary: "Reset a student or teacher password to the shared first password",
  })
  @ApiOkResponse({
    description:
      "Password reset to the shared first password. Give it to the user; they must change it after sign-in.",
  })
  resetPassword(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
  ) {
    return this.users.resetPassword(actor, id);
  }

  @Delete(":id")
  @Roles("ADMIN", "SUPERADMIN")
  @UseGuards(CsrfGuard)
  @ApiOperation({ summary: "Delete a user account" })
  @ApiOkResponse({ description: "User deleted" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.users.remove(actor, id);
  }
}

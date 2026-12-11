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
import { CreateQuizDto } from "./dto/create-quiz.dto.js";
import { UpdateQuizDto } from "./dto/update-quiz.dto.js";
import { QueryQuizzesDto } from "./dto/query-quizzes.dto.js";
import { QuizzesService } from "./quizzes.service.js";

@ApiTags("quizzes")
@ApiBearerAuth()
@Controller("quizzes")
export class QuizzesController {
  constructor(private readonly quizzes: QuizzesService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List quizzes" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryQuizzesDto) {
    return this.quizzes.list(actor, query.courseId);
  }

  @Get(":id")
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "Get a quiz with its questions" })
  @ApiOkResponse({ description: "Quiz detail" })
  findOne(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.quizzes.findOne(actor, id);
  }

  @Post()
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Create a quiz" })
  @ApiCreatedResponse({ description: "Quiz created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateQuizDto) {
    return this.quizzes.create(actor, dto);
  }

  @Patch(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Update a quiz" })
  @ApiOkResponse({ description: "Quiz updated" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateQuizDto,
  ) {
    return this.quizzes.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Delete a quiz" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.quizzes.remove(actor, id);
  }
}

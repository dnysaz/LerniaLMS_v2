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
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CreateTodoDto } from "./dto/create-todo.dto.js";
import { QueryTodosDto } from "./dto/query-todos.dto.js";
import { TodosService } from "./todos.service.js";

@ApiTags("todos")
@ApiBearerAuth()
@Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
@Controller("todos")
export class TodosController {
  constructor(private readonly todos: TodosService) {}

  @Get()
  list(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: QueryTodosDto,
  ) {
    return this.todos.list(actor, query.schoolId);
  }

  @Post()
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateTodoDto) {
    return this.todos.create(actor, dto);
  }

  @Patch(":id")
  toggle(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.todos.toggle(id, actor);
  }

  @Delete(":id")
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.todos.remove(id, actor);
  }
}

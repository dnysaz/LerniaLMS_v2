import { Post, Body, Controller, Get, Param, Patch, Delete, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOkResponse, ApiTags } from "@nestjs/swagger";
import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { CreateTodoDto } from "./dto/create-todo.dto.js";
import { TodosService } from "./todos.service.js";

@ApiTags("todos")
@ApiBearerAuth()
@Controller("todos")
export class TodosController {
  constructor(private readonly todos: TodosService) {}

  @Get()
  @UseGuards()
  list(@CurrentUser() actor: AuthenticatedUser, @Query("schoolId") schoolId?: string) {
    return this.todos.list(actor?.id, schoolId);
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
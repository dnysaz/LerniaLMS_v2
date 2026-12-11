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
import { BoardService } from "./board.service.js";
import { QueryBoardDto } from "./dto/query-board.dto.js";
import { CreateBoardNoteDto } from "./dto/create-board-note.dto.js";
import { UpdateBoardNoteDto } from "./dto/update-board-note.dto.js";

@ApiTags("board")
@ApiBearerAuth()
@Controller("board")
export class BoardController {
  constructor(private readonly board: BoardService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List digital board notes for a class" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryBoardDto) {
    return this.board.list(actor, query.classId);
  }

  @Post()
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Post a note to a class board and notify its students" })
  @ApiCreatedResponse({ description: "Board note created" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateBoardNoteDto) {
    return this.board.create(actor, dto);
  }

  @Patch(":id")
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Edit or pin a board note" })
  @ApiOkResponse({ description: "Board note updated" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateBoardNoteDto,
  ) {
    return this.board.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Delete a board note" })
  @ApiOkResponse({ description: "Board note deleted" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.board.remove(actor, id);
  }
}

import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  Query,
} from "@nestjs/common";
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from "@nestjs/swagger";
import { Throttle } from "@nestjs/throttler";

import { CurrentUser } from "../../common/decorators/current-user.decorator.js";
import { Roles } from "../../common/decorators/roles.decorator.js";
import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { AttendanceRecapQueryDto } from "./dto/attendance-recap-query.dto.js";
import { BulkAttendanceDto } from "./dto/bulk-attendance.dto.js";
import { CreateAttendanceDto } from "./dto/create-attendance.dto.js";
import { QueryAttendanceDto } from "./dto/query-attendance.dto.js";
import { UpdateAttendanceDto } from "./dto/update-attendance.dto.js";
import { AttendanceService } from "./attendance.service.js";

@ApiTags("attendance")
@ApiBearerAuth()
@Controller("attendance")
export class AttendanceController {
  constructor(private readonly attendance: AttendanceService) {}

  @Get()
  @Roles("ADMIN", "TEACHER", "STUDENT", "SUPERADMIN")
  @ApiOperation({ summary: "List attendance records" })
  list(@CurrentUser() actor: AuthenticatedUser, @Query() query: QueryAttendanceDto) {
    return this.attendance.list(actor, query);
  }

  @Get("recap")
  @Roles("ADMIN", "SUPERADMIN")
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @ApiOperation({
    summary: "Attendance recap per class for a date range (default 30 days)",
  })
  recap(
    @CurrentUser() actor: AuthenticatedUser,
    @Query() query: AttendanceRecapQueryDto,
  ) {
    return this.attendance.recap(actor, query);
  }

  @Put("bulk")
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Save attendance for a whole class and date" })
  bulk(
    @CurrentUser() actor: AuthenticatedUser,
    @Body() dto: BulkAttendanceDto,
  ) {
    return this.attendance.bulk(actor, dto);
  }

  @Post()
  @Roles("TEACHER", "ADMIN", "SUPERADMIN")
  @ApiOperation({ summary: "Record attendance" })
  @ApiCreatedResponse({ description: "Attendance recorded" })
  create(@CurrentUser() actor: AuthenticatedUser, @Body() dto: CreateAttendanceDto) {
    return this.attendance.create(actor, dto);
  }

  @Patch(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Correct an attendance record" })
  @ApiOkResponse({ description: "Attendance updated" })
  update(
    @CurrentUser() actor: AuthenticatedUser,
    @Param("id") id: string,
    @Body() dto: UpdateAttendanceDto,
  ) {
    return this.attendance.update(actor, id, dto);
  }

  @Delete(":id")
  @Roles("ADMIN", "TEACHER", "SUPERADMIN")
  @ApiOperation({ summary: "Delete attendance record" })
  remove(@CurrentUser() actor: AuthenticatedUser, @Param("id") id: string) {
    return this.attendance.remove(actor, id);
  }
}

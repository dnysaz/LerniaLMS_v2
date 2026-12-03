import { IsEnum } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { AttendanceStatus } from "@prisma/client";

export class UpdateAttendanceDto {
  @ApiProperty({ enum: AttendanceStatus })
  @IsEnum(AttendanceStatus)
  status!: AttendanceStatus;
}

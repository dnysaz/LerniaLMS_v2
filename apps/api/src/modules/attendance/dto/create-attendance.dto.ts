import { IsDateString, IsEnum, IsString } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";
import { AttendanceStatus } from "@prisma/client";

export class CreateAttendanceDto {
  @ApiProperty()
  @IsString()
  classId!: string;

  @ApiProperty()
  @IsString()
  studentId!: string;

  @ApiProperty()
  @IsDateString()
  date!: string;

  @ApiProperty({ enum: AttendanceStatus })
  @IsEnum(AttendanceStatus)
  status!: AttendanceStatus;
}

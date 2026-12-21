import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsOptional, IsString } from "class-validator";

export class AttendanceRecapQueryDto {
  @ApiPropertyOptional({ description: "Only include this class." })
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional({
    description: "Inclusive lower bound (YYYY-MM-DD). Defaults to 30 days ago.",
  })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({
    description: "Inclusive upper bound (YYYY-MM-DD). Defaults to today.",
  })
  @IsOptional()
  @IsDateString()
  to?: string;
}

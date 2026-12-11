import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsOptional } from "class-validator";

export class QueryClassDayDto {
  @ApiPropertyOptional({ description: "ISO date string (YYYY-MM-DD or ISO datetime)" })
  @IsOptional()
  @IsDateString()
  date?: string;
}

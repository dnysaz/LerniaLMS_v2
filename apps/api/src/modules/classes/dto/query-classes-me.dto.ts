import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsDateString, IsOptional } from "class-validator";

export class QueryClassesMeDto {
  @ApiPropertyOptional({ description: "ISO date string" })
  @IsOptional()
  @IsDateString()
  date?: string;
}

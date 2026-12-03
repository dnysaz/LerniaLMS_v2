import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength } from "class-validator";

import { PaginationQueryDto } from "../../../common/dto/pagination-query.dto.js";

export class QuerySchoolsDto extends PaginationQueryDto {
  @ApiPropertyOptional({ description: "Search by name or slug" })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;
}

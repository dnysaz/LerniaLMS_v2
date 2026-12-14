import { ApiPropertyOptional } from "@nestjs/swagger";
import { ROLES, type Role } from "@lernialms/shared";
import { IsIn, IsOptional, IsString, MaxLength } from "class-validator";

import { PaginationQueryDto } from "../../../common/dto/pagination-query.dto.js";

const USER_STATUSES = ["INVITED", "ACTIVE", "SUSPENDED", "GRADUATED"] as const;

export class QueryUsersDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: ROLES })
  @IsOptional()
  @IsIn(ROLES)
  role?: Role;

  @ApiPropertyOptional({ enum: USER_STATUSES })
  @IsOptional()
  @IsIn(USER_STATUSES)
  status?: (typeof USER_STATUSES)[number];

  @ApiPropertyOptional({ description: "Search by name or email" })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  search?: string;

  @ApiPropertyOptional({ description: "Filter school (superadmin only)" })
  @IsOptional()
  @IsString()
  schoolId?: string;

  @ApiPropertyOptional({ description: "Filter by class" })
  @IsOptional()
  @IsString()
  classId?: string;
}

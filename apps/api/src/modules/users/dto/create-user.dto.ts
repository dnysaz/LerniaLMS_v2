import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import type { Role } from "@lernialms/shared";
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

const CREATABLE_ROLES = ["ADMIN", "TEACHER", "STUDENT"] as const;

export class CreateUserDto {
  @ApiProperty({ example: "teacher@example.com" })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiProperty({ example: "Jordan Lee" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ enum: CREATABLE_ROLES, example: "TEACHER" })
  @IsIn(CREATABLE_ROLES)
  role!: Role;

  @ApiPropertyOptional({
    description: "Required for superadmin when creating cross-school accounts",
  })
  @IsOptional()
  @IsString()
  schoolId?: string;
}

import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEmail,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

import { SAFE_AVATAR_URL_PATTERN } from "../../../common/safe-url.js";

// An admin can set any state the database knows: INVITED keeps the account
// waiting for a first sign-in, ACTIVE lets it in, SUSPENDED blocks it, and
// GRADUATED keeps a finished student as an admin-only archive.
const EDITABLE_STATUS = ["INVITED", "ACTIVE", "SUSPENDED", "GRADUATED"] as const;

export class UpdateUserDto {
  @ApiPropertyOptional({ example: "Jordan Lee" })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: "jordan@example.com" })
  @IsOptional()
  @IsEmail()
  @MaxLength(160)
  email?: string;

  @ApiPropertyOptional({ enum: EDITABLE_STATUS })
  @IsOptional()
  @IsIn(EDITABLE_STATUS)
  status?: (typeof EDITABLE_STATUS)[number];

  @ApiPropertyOptional({
    nullable: true,
    description:
      "Student class id, or null to remove the class assignment. Only students can be assigned.",
  })
  @IsOptional()
  @IsString()
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2_000_000)
  @Matches(SAFE_AVATAR_URL_PATTERN, {
    message:
      "Avatar must be an http(s) URL or a PNG, JPEG, WebP or GIF data URL",
  })
  avatarUrl?: string | null;

  @ApiPropertyOptional({ nullable: true, example: "+62 812-3456-7890" })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  bio?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  address?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  parentName?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  previousSchool?: string | null;

  @ApiPropertyOptional({ nullable: true, example: 2024 })
  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(2100)
  entryYear?: number | null;

  @ApiPropertyOptional({ enum: ["id", "en"], description: "Interface language of the account" })
  @IsOptional()
  @IsIn(["id", "en"])
  preferredLocale?: "id" | "en";
}

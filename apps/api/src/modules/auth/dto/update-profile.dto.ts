import { ApiPropertyOptional } from "@nestjs/swagger";
import {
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

import { UI_LOCALES, type UiLocale } from "@lernialms/shared";

import { SAFE_AVATAR_URL_PATTERN } from "../../../common/safe-url.js";

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: "Alex Morgan" })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({
    example: "https://cdn.lernialms.com/avatars/school.png",
    nullable: true,
  })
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

  @ApiPropertyOptional({ enum: UI_LOCALES, example: "id" })
  @IsOptional()
  @IsIn(UI_LOCALES)
  preferredLocale?: UiLocale;
}

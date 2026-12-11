import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

import { UI_LOCALES, type UiLocale } from "@lernialms/shared";

export class RegisterDto {
  @ApiProperty({ example: "Springfield Academy" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  schoolName!: string;

  @ApiProperty({ example: "Alex Morgan" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: "admin@example.com" })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiProperty({ example: "StrongPass123!", minLength: 10 })
  @IsString()
  @MinLength(10)
  @MaxLength(72)
  password!: string;

  @ApiPropertyOptional({ enum: UI_LOCALES, example: "id" })
  @IsOptional()
  @IsIn(UI_LOCALES)
  preferredLocale?: UiLocale;
}

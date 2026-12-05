import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MaxLength, MinLength } from "class-validator";

export class UpdateSchoolDto {
  @ApiProperty({ example: "Springfield Academy" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({
    description:
      "School subdomain slug (e.g. school). Lowercase letters, digits and hyphens only.",
    example: "school",
  })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(48)
  @Matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
    message: "Slug must be lowercase letters, digits and single hyphens only",
  })
  slug?: string;
}
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class CreateTeacherDto {
  @ApiProperty({ example: "Jordan Lee" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({
    type: [String],
    description: "Classes the teacher becomes homeroom teacher for.",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  classIds?: string[];

  @ApiPropertyOptional({
    type: [String],
    description:
      "Classes where the teacher teaches one subject. Separate from homeroom (classIds).",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  subjectClassIds?: string[];
}

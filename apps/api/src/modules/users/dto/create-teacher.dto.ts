import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  ArrayMaxSize,
  IsArray,
  IsEmail,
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

  @ApiProperty({ example: "jordan@example.com" })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiPropertyOptional({
    type: [String],
    description: "Classes the teacher becomes homeroom teacher for.",
  })
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(50)
  @IsString({ each: true })
  classIds?: string[];
}

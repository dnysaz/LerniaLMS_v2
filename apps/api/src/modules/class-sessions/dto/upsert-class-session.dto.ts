import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsDateString,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class UpsertClassSessionDto {
  @ApiProperty()
  @IsString()
  classId!: string;

  @ApiProperty({ example: "2026-11-10" })
  @IsDateString()
  date!: string;

  @ApiProperty({ example: "Introduction to fractions" })
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  topic!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  notes?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  courseId?: string | null;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  quizId?: string | null;

  @ApiPropertyOptional({ type: [String] })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  lessonIds?: string[];
}

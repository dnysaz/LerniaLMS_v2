import { Type } from "class-transformer";
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsOptional,
  IsString,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { CourseStatus, QuizKind } from "@prisma/client";

import { QuizQuestionInputDto } from "./quiz-question.dto.js";

export class UpdateQuizDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  title?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  courseId?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string | null;

  @ApiPropertyOptional({ description: "Quiz thumbnail as a WebP data URL." })
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @ApiPropertyOptional({
    description: "ISO date string, or null to clear the due date.",
    nullable: true,
  })
  @IsOptional()
  @IsDateString()
  dueDate?: string | null;

  @ApiPropertyOptional({ description: "Teacher responsible for the quiz.", nullable: true })
  @IsOptional()
  @IsString()
  teacherId?: string | null;

  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({ enum: QuizKind })
  @IsOptional()
  @IsEnum(QuizKind)
  kind?: QuizKind;

  @ApiPropertyOptional({
    type: [QuizQuestionInputDto],
    description:
      "When provided, replaces the quiz question list with the submitted questions.",
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionInputDto)
  questions?: QuizQuestionInputDto[];
}

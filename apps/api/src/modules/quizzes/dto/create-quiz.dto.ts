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
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { CourseStatus, QuizKind } from "@prisma/client";

import { QuizQuestionInputDto } from "./quiz-question.dto.js";

export class CreateQuizDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  title!: string;

  @ApiProperty()
  @IsString()
  courseId!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ description: "Quiz thumbnail as a WebP data URL." })
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @ApiPropertyOptional()
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ description: "Teacher responsible for the quiz." })
  @IsOptional()
  @IsString()
  teacherId?: string | null;

  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({ enum: QuizKind, default: QuizKind.QUIZ })
  @IsOptional()
  @IsEnum(QuizKind)
  kind?: QuizKind;

  @ApiPropertyOptional({
    type: [QuizQuestionInputDto],
    description: "Questions to create with the quiz. Existing questions are kept.",
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizQuestionInputDto)
  questions?: QuizQuestionInputDto[];
}

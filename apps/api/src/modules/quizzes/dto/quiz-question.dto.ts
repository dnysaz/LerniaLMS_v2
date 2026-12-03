import { Type } from "class-transformer";
import {
  IsArray,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { QuizQuestionType } from "@prisma/client";

export const QUIZ_VIDEO_PLATFORMS = [
  "YOUTUBE",
  "TIKTOK",
  "INSTAGRAM",
  "GOOGLE_DRIVE",
] as const;

export type QuizVideoPlatform = (typeof QUIZ_VIDEO_PLATFORMS)[number];

export class QuizOptionInputDto {
  @ApiProperty({ example: "12" })
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  label!: string;

  @ApiPropertyOptional({
    description: "Marks this option as a correct answer.",
  })
  @IsOptional()
  @IsBoolean()
  isCorrect?: boolean;
}

export class QuizQuestionInputDto {
  @ApiProperty({ example: "What is 3 × 4?" })
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  prompt!: string;

  @ApiProperty({ enum: QuizQuestionType })
  @IsEnum(QuizQuestionType)
  type!: QuizQuestionType;

  @ApiPropertyOptional({ default: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(1000)
  points?: number;

  @ApiPropertyOptional({
    description:
      "Expected answer for short-answer questions, or grading notes/rubric for video and custom tasks.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  answerKey?: string | null;

  @ApiPropertyOptional({
    description:
      "Video providers accepted for a video assignment. Only used when type is VIDEO_ASSIGNMENT.",
    enum: QUIZ_VIDEO_PLATFORMS,
    isArray: true,
  })
  @IsOptional()
  @IsArray()
  @IsIn(QUIZ_VIDEO_PLATFORMS, { each: true })
  allowedPlatforms?: QuizVideoPlatform[];

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  explanation?: string | null;

  @ApiPropertyOptional({ type: [QuizOptionInputDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => QuizOptionInputDto)
  options?: QuizOptionInputDto[];
}

import { Type } from "class-transformer";
import {
  IsArray,
  IsEnum,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";
import { CourseStatus } from "@prisma/client";

import { CourseMaterialDto } from "./create-course.dto.js";

export class UpdateCourseDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  description?: string | null;

  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional({ nullable: true })
  @IsOptional()
  @IsString()
  classId?: string | null;

  @ApiPropertyOptional({
    description:
      "Teacher responsible for the course. Only school admins can reassign a course.",
    nullable: true,
  })
  @IsOptional()
  @IsString()
  teacherId?: string | null;

  @ApiPropertyOptional({ description: "Cover image as a WebP data URL.", nullable: true })
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @ApiPropertyOptional({ description: "Curriculum PDF URL in object storage.", nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  curriculumUrl?: string | null;

  @ApiPropertyOptional({ description: "Original curriculum PDF filename.", nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  curriculumName?: string | null;

  @ApiPropertyOptional({
    type: [CourseMaterialDto],
    description:
      "When provided, replaces the course material list with the submitted materials.",
  })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseMaterialDto)
  materials?: CourseMaterialDto[];
}

import {
  IsArray,
  IsEnum,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";
import { Type } from "class-transformer";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { CourseStatus } from "@prisma/client";
import { MATERIAL_TYPES, type MaterialType } from "@lernialms/shared";

export class CourseMaterialDto {
  @ApiPropertyOptional({
    description:
      "Existing lesson id. Omit (or send a draft id) when creating a new material.",
  })
  @IsOptional()
  @IsString()
  id?: string;

  @ApiProperty()
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiProperty({ enum: MATERIAL_TYPES })
  @IsIn(MATERIAL_TYPES)
  type!: MaterialType;

  @ApiPropertyOptional({
    description:
      "Share link, embed link, or a base64 data URL for an uploaded PDF.",
  })
  @IsOptional()
  @IsString()
  url?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;
}

export class CreateCourseDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  title!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  description?: string;

  @ApiPropertyOptional({ enum: CourseStatus })
  @IsOptional()
  @IsEnum(CourseStatus)
  status?: CourseStatus;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  classId?: string;

  @ApiPropertyOptional({ description: "Teacher responsible for the course." })
  @IsOptional()
  @IsString()
  teacherId?: string;

  @ApiPropertyOptional({ description: "Cover image as a WebP data URL." })
  @IsOptional()
  @IsString()
  imageUrl?: string | null;

  @ApiPropertyOptional({ description: "Curriculum PDF URL in object storage." })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  curriculumUrl?: string | null;

  @ApiPropertyOptional({ description: "Original curriculum PDF filename." })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  curriculumName?: string | null;

  @ApiPropertyOptional({ type: [CourseMaterialDto] })
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => CourseMaterialDto)
  materials?: CourseMaterialDto[];
}

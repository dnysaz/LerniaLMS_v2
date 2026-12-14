import { ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";

export class UpdateClassDto {
  @ApiPropertyOptional({ example: "Class 7A" })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name?: string;

  @ApiPropertyOptional({ example: "Main class for grade 7 students." })
  @IsOptional()
  @IsString()
  @MaxLength(600)
  description?: string | null;

  @ApiPropertyOptional({
    description: "Compressed class image as a data URL",
  })
  @IsOptional()
  @IsString()
  @MaxLength(200_000)
  imageUrl?: string | null;

  @ApiPropertyOptional({ example: 32 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(1000)
  maxStudents?: number | null;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @ApiPropertyOptional({ example: "teacher-id" })
  @IsOptional()
  @IsString()
  homeroomTeacherId?: string | null;

  @ApiPropertyOptional({
    example: ["teacher-id-1", "teacher-id-2"],
    description:
      "Subject teachers assigned to this class. Separate from the homeroom teacher. Undefined keeps the current list; an empty array clears it.",
  })
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  teacherIds?: string[];

  @ApiPropertyOptional({
    example: [2],
    description: "Weekdays the class meets: 1=Monday … 7=Sunday.",
  })
  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Max(7, { each: true })
  scheduleDays?: number[];
}

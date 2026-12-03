import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsInt, IsOptional, IsString, Min } from "class-validator";

export class CreateEnrollmentDto {
  @ApiProperty()
  @IsString()
  studentId!: string;

  @ApiProperty()
  @IsString()
  courseId!: string;
}

export class UpdateLessonProgressDto {
  @ApiProperty()
  @IsString()
  lessonId!: string;

  @ApiPropertyOptional({
    description: "Additional seconds spent, added to the stored total.",
  })
  @IsOptional()
  @IsInt()
  @Min(0)
  secondsSpent?: number;

  @ApiPropertyOptional({ description: "Mark the lesson as completed." })
  @IsOptional()
  completed?: boolean;
}

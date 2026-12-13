import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class CreateStudentDto {
  @ApiProperty({ example: "Ayu Putri" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiPropertyOptional({
    description:
      "Optional class assignment. Students can also be created first and assigned later.",
  })
  @IsOptional()
  @IsString()
  classId?: string;
}

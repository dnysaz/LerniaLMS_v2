import { IsOptional, IsString, MaxLength } from "class-validator";
import { ApiPropertyOptional } from "@nestjs/swagger";

import { TeacherRecapQueryDto } from "./teacher-recap-query.dto.js";

export class SendTeacherRecapDto extends TeacherRecapQueryDto {
  @ApiPropertyOptional({
    description: "Short note from the teacher shown to the school admin.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  note?: string;
}

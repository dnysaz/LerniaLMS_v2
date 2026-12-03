import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString } from "class-validator";

export class AssignClassDto {
  @ApiPropertyOptional({
    nullable: true,
    description: "Class id, or null/omitted to remove the class assignment.",
  })
  @IsOptional()
  @IsString()
  classId?: string | null;
}

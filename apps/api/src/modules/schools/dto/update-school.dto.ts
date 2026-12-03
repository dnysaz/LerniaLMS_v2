import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class UpdateSchoolDto {
  @ApiProperty({ example: "Springfield Academy" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;
}

import { ApiProperty } from "@nestjs/swagger";
import { IsOptional, IsString, MaxLength } from "class-validator";

export class UpdateIdPatternDto {
  @ApiProperty({
    example: "001.{seq:3}.{year}",
    nullable: true,
    description:
      "Tokens: {class} class code, {year} four digit year, {seq} running number ({seq:4} sets the width). Send an empty string to remove the pattern.",
  })
  @IsOptional()
  @IsString()
  @MaxLength(40)
  pattern?: string | null;
}

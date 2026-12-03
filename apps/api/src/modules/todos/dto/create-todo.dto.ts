import { ApiProperty } from "@nestjs/swagger";
import { IsString, IsBoolean, IsOptional } from "class-validator";

export class CreateTodoDto {
  @ApiProperty({ example: "Pay this month's invoice" })
  @IsString()
  title!: string;

  @ApiProperty({ example: false, default: false })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;
}
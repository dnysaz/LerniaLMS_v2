import { Type } from "class-transformer";
import { IsString, MinLength } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class CreateSnapPaymentDto {
  @ApiProperty({ example: "plan-id" })
  @IsString()
  @MinLength(1)
  planId!: string;
}

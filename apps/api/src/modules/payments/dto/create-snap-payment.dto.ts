import { Type } from "class-transformer";
import { IsInt, IsOptional, IsString, Min, MinLength } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateSnapPaymentDto {
  @ApiProperty({ example: "plan-id" })
  @IsString()
  @MinLength(1)
  planId!: string;

  @ApiPropertyOptional({
    description: "Billing period in months",
    example: 6,
    minimum: 1,
  })
  @IsOptional()
  @IsInt()
  @Min(1)
  months?: number;
}

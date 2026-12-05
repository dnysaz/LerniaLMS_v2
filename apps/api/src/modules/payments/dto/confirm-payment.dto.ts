import { IsInt, IsOptional, IsString, Min, MinLength } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class ConfirmPaymentDto {
  @ApiProperty({ example: "plan-id" })
  @IsString()
  @MinLength(1)
  planId!: string;

  @ApiPropertyOptional({
    description:
      "Midtrans order id returned by /payments/snap. Required for paid plans.",
  })
  @IsOptional()
  @IsString()
  orderId?: string;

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

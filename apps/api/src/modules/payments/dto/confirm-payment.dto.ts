import { IsOptional, IsString, MinLength } from "class-validator";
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
}

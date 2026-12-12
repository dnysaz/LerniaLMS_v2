import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreateCustomPricingRequestDto {
  @ApiProperty()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  institution!: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @ApiProperty({ example: 150 })
  @IsInt()
  @Min(1)
  students!: number;

  @ApiProperty({ example: 15 })
  @IsInt()
  @Min(1)
  teachers!: number;

  @ApiProperty({ example: 6 })
  @IsString()
  @IsIn(["1", "3", "6", "12"])
  cycle!: string;

  @ApiPropertyOptional({ example: 5900 })
  @IsOptional()
  @IsInt()
  @Min(0)
  proposedPrice?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  needs?: string;
}

export class RedeemCustomPricingCodeDto {
  @ApiProperty({ example: "483920" })
  @IsString()
  @Matches(/^\d{6}$/)
  code!: string;
}

export class RejectCustomPricingRequestDto {
  @ApiPropertyOptional({ description: "Optional reason for the rejection" })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

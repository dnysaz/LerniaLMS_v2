import { IsBoolean, IsInt, IsIn, IsOptional, IsString, Min, MinLength } from "class-validator";
import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

export class CreatePlanDto {
  @ApiProperty()
  @IsString()
  @MinLength(1)
  name!: string;

  @ApiProperty()
  @IsInt()
  @Min(0)
  pricePerStudent!: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  maxStudents!: number;

  @ApiProperty()
  @IsInt()
  @Min(1)
  maxTeachers!: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  maxAdmins?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  features?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  recommended?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  showDiscount?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPopular?: boolean;

  @ApiPropertyOptional()
  @IsOptional()
  @IsBoolean()
  isPublic?: boolean;

  @ApiPropertyOptional()
  @IsString()
  @IsIn(["1", "3", "6", "12"])
  cycle?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  taxPercentage?: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(0)
  discountPercentage?: number;
}
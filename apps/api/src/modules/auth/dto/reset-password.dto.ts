import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class ResetPasswordDto {
  @ApiProperty({ description: "Token from the password reset email link" })
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  token!: string;

  @ApiProperty({ example: "StrongPass123!", minLength: 10 })
  @IsString()
  @MinLength(10)
  @MaxLength(72)
  newPassword!: string;
}

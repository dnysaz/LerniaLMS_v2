import { ApiProperty } from "@nestjs/swagger";
import { IsString, MaxLength, MinLength } from "class-validator";

export class VerifyEmailDto {
  @ApiProperty({ description: "Token from the confirmation email link" })
  @IsString()
  @MinLength(10)
  @MaxLength(200)
  token!: string;
}

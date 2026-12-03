import { ApiProperty } from "@nestjs/swagger";
import { IsEmail, MaxLength } from "class-validator";

export class ForgotPasswordDto {
  @ApiProperty({ example: "admin@school.sch.id" })
  @IsEmail()
  @MaxLength(160)
  email!: string;
}

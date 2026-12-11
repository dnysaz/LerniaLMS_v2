import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsEmail, IsIn, IsOptional, IsString, MaxLength } from "class-validator";

export class LoginDto {
  @ApiProperty({ example: "admin@example.com" })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiProperty({ example: "Admin123!" })
  @IsString()
  @MaxLength(72)
  password!: string;

  // Portal logins send the role of the form being used, because one email
  // may own both an admin and a teacher account of the same school.
  @ApiPropertyOptional({ enum: ["TEACHER", "STUDENT"] })
  @IsOptional()
  @IsIn(["TEACHER", "STUDENT"])
  role?: "TEACHER" | "STUDENT";
}

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export const CONTACT_SUBJECTS = [
  "General Inquiry",
  "Technical Support",
  "Sales & Pricing",
  "Partnership Opportunity",
  "Feature Request/Feedback",
  "Other",
] as const;

export type ContactSubject = (typeof CONTACT_SUBJECTS)[number];

export class ContactDto {
  @ApiProperty({ example: "Ayu Pratama" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: "ayu@school.sch.id" })
  @IsEmail()
  @MaxLength(160)
  email!: string;

  @ApiPropertyOptional({ example: "SMA Negeri 1" })
  @IsOptional()
  @IsString()
  @MaxLength(160)
  institution?: string;

  @ApiProperty({ enum: CONTACT_SUBJECTS })
  @IsIn(CONTACT_SUBJECTS)
  subject!: ContactSubject;

  @ApiProperty({
    example: "I would like to learn more about pricing for 400 students.",
  })
  @IsString()
  @MinLength(10)
  @MaxLength(5000)
  message!: string;

  /**
   * Honeypot field. Real users never see or fill this; bots usually do.
   * When it is filled the request is accepted but no email is sent.
   */
  @ApiPropertyOptional({ description: "Leave empty" })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  website?: string;
}

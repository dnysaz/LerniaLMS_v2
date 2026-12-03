import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class UploadDocumentDto {
  @ApiProperty({
    description: "Base64 data URL of the PDF document.",
  })
  @IsString()
  @MaxLength(8_000_000)
  @Matches(/^data:application\/pdf;base64,/, {
    message: "Document must be a PDF data URL",
  })
  dataUrl!: string;

  @ApiPropertyOptional({
    description: "Storage folder, e.g. curriculum.",
    default: "curriculum",
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]{1,32}$/i, { message: "Invalid folder" })
  folder?: string;
}

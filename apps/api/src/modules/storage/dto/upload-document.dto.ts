import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class UploadDocumentDto {
  @ApiProperty({
    description:
      "Base64 data URL of a small PDF (legacy endpoint, ~750 KB max). Use POST /storage/presign for larger files.",
  })
  @IsString()
  @MaxLength(1_000_000)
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

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  Max,
  Min,
} from "class-validator";

const ALLOWED_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
];

const MAX_BYTES = 5 * 1024 * 1024;

export class PresignUploadDto {
  @ApiProperty({
    description: "MIME type of the file to upload.",
    enum: ALLOWED_TYPES,
  })
  @IsIn(ALLOWED_TYPES)
  contentType!: string;

  @ApiProperty({
    description: "Exact file size in bytes (1 byte – 5 MB).",
  })
  @IsInt()
  @Min(1)
  @Max(MAX_BYTES)
  size!: number;

  @ApiPropertyOptional({
    description: "Storage folder, e.g. curriculum, avatar, logo or cover.",
    default: "misc",
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]{1,32}$/i, { message: "Invalid folder" })
  folder?: string;
}

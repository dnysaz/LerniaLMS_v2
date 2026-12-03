import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsString, Matches, MaxLength } from "class-validator";

export class UploadImageDto {
  @ApiProperty({
    description:
      "Base64 data URL of the image (already compressed on the client).",
  })
  @IsString()
  @MaxLength(8_000_000)
  @Matches(/^data:image\/(png|jpe?g|webp|gif);base64,/, {
    message: "Image must be a PNG, JPG, WebP or GIF data URL",
  })
  dataUrl!: string;

  @ApiPropertyOptional({
    description: "Storage folder, e.g. avatar, logo or cover.",
    default: "misc",
  })
  @IsOptional()
  @IsString()
  @Matches(/^[a-z0-9-]{1,32}$/i, { message: "Invalid folder" })
  folder?: string;
}

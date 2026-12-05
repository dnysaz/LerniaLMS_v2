import { ApiProperty } from "@nestjs/swagger";
import { IsString, Matches } from "class-validator";

export class VerifyUploadDto {
  @ApiProperty({
    description: "Object key returned by POST /storage/presign.",
  })
  @IsString()
  @Matches(/^[a-zA-Z0-9_./-]{1,512}$/, { message: "Invalid storage key" })
  key!: string;
}

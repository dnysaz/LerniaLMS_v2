import { IsString } from "class-validator";
import { ApiProperty } from "@nestjs/swagger";

export class UpsertSettingDto {
  @ApiProperty()
  @IsString()
  key!: string;

  @ApiProperty()
  @IsString()
  value!: string;
}

import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import {
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export const BOARD_COLORS = [
  "yellow",
  "blue",
  "green",
  "pink",
  "purple",
] as const;

export class CreateBoardNoteDto {
  @ApiProperty()
  @IsString()
  classId!: string;

  @ApiPropertyOptional({ maxLength: 120 })
  @IsOptional()
  @IsString()
  @MaxLength(120)
  title?: string | null;

  @ApiProperty({ maxLength: 5000 })
  @IsString()
  @MinLength(1)
  @MaxLength(5000)
  content!: string;

  @ApiPropertyOptional({ enum: BOARD_COLORS, default: "yellow" })
  @IsOptional()
  @IsIn(BOARD_COLORS)
  color?: string;

  @ApiPropertyOptional({ default: false })
  @IsOptional()
  @IsBoolean()
  pinned?: boolean;
}

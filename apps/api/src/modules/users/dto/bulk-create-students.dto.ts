import { ApiProperty } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsEmail,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";

export class BulkStudentRowDto {
  @ApiProperty({ example: "Ayu Putri" })
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @ApiProperty({ example: "ayu@example.com" })
  @IsEmail()
  @MaxLength(160)
  email!: string;
}

export class BulkCreateStudentsDto {
  @ApiProperty({ type: [BulkStudentRowDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(500)
  @ValidateNested({ each: true })
  @Type(() => BulkStudentRowDto)
  students!: BulkStudentRowDto[];
}

import { ApiProperty } from "@nestjs/swagger";
import { IsBoolean, IsString } from "class-validator";

export class SetClassCourseDto {
  @ApiProperty()
  @IsString()
  courseId!: string;

  @ApiProperty({ description: "Attach the course to the class when true." })
  @IsBoolean()
  attach!: boolean;
}

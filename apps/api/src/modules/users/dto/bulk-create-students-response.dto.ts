import { ApiProperty } from "@nestjs/swagger";

import { UserProfileDto } from "../../auth/dto/auth-response.dto.js";

export class BulkStudentFailureDto {
  @ApiProperty({ example: "Ayu Putri" })
  name!: string;

  @ApiProperty({ example: "ayu@example.com" })
  email!: string;

  @ApiProperty({ example: "Email is already registered" })
  error!: string;
}

export class BulkCreateStudentsResponseDto {
  @ApiProperty({ type: [UserProfileDto] })
  created!: UserProfileDto[];

  @ApiProperty({ type: [BulkStudentFailureDto] })
  failed!: BulkStudentFailureDto[];

  @ApiProperty()
  credentialsEmailPending!: boolean;
}

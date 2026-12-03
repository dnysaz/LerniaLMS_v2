import { ApiProperty } from "@nestjs/swagger";

import { UserProfileDto } from "../../auth/dto/auth-response.dto.js";

export class CreateUserResponseDto {
  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;

  @ApiProperty({
    description:
      "True while the email provider is not configured. The password is hashed and never returned to the admin.",
  })
  credentialsEmailPending!: boolean;
}

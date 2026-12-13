import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";

import { ROLES, type Role, type UserProfile } from "@lernialms/shared";

export class UserProfileDto implements UserProfile {
  @ApiProperty()
  id!: string;

  @ApiProperty()
  name!: string;

  @ApiProperty()
  email!: string;

  @ApiProperty({ enum: ROLES })
  role!: Role;

  @ApiProperty({ enum: ["INVITED", "ACTIVE", "SUSPENDED"] })
  status!: UserProfile["status"];

  @ApiProperty({ nullable: true, type: String })
  schoolId!: string | null;

  @ApiProperty({ nullable: true, type: String })
  schoolName!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  schoolSlug?: string | null;

  @ApiProperty({ nullable: true, type: String })
  avatarUrl!: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  classId?: string | null;

  @ApiPropertyOptional({ nullable: true, type: String })
  className?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: "System-generated student identifier",
  })
  studentCode?: string | null;

  @ApiPropertyOptional({
    nullable: true,
    type: String,
    description: "When the account email was confirmed",
  })
  emailVerifiedAt?: string | null;

  @ApiPropertyOptional({
    description: "True while the account still uses the shared first password",
  })
  mustChangePassword?: boolean;

  @ApiPropertyOptional({ description: "When the account was created" })
  createdAt?: string;
}

export class AuthResponseDto {
  @ApiProperty()
  accessToken!: string;

  @ApiProperty({ type: UserProfileDto })
  user!: UserProfileDto;

  @ApiPropertyOptional({
    description:
      "Only returned on register: true when the confirmation email could not be delivered",
  })
  verificationEmailPending?: boolean;
}

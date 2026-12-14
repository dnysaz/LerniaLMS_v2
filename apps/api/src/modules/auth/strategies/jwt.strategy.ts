import { Injectable, UnauthorizedException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PassportStrategy } from "@nestjs/passport";
import { ExtractJwt, Strategy } from "passport-jwt";

import type { AuthenticatedUser, JwtPayload } from "../../../common/types/authenticated-user.js";
import { PrismaService } from "../../../prisma/prisma.service.js";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(
    config: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: config.getOrThrow<string>("JWT_SECRET"),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthenticatedUser> {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        schoolId: true,
        classId: true,
        avatarUrl: true,
        status: true,
        school: { select: { name: true } },
      },
    });

    if (
      !user ||
      user.status === "SUSPENDED" ||
      user.status === "GRADUATED"
    ) {
      throw new UnauthorizedException("Invalid session");
    }

    return {
      id: user.id,
      email: user.email,
      name: user.name,
      role: user.role as AuthenticatedUser["role"],
      schoolId: user.schoolId,
      schoolName: user.school?.name ?? null,
      avatarUrl: user.avatarUrl,
      classId: user.classId,
    };
  }
}

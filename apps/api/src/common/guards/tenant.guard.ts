import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";

import { IS_PUBLIC_KEY } from "../decorators/public.decorator.js";
import type { AuthenticatedUser } from "../types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";

/**
 * Enforces tenant isolation for school subdomains.
 *
 * The frontend forwards the resolved school slug in the `x-school-slug`
 * header. When present, the authenticated user must belong to that school.
 * Requests without the header target the main site (lernialms.com) and are
 * only allowed for platform-wide roles (SUPERADMIN) and school admins.
 */
@Injectable()
export class TenantGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) {
      return true;
    }

    const request = context
      .switchToHttp()
      .getRequest<{ user?: AuthenticatedUser; headers: Record<string, unknown> }>();
    const user = request.user;

    // Unauthenticated requests are handled by the JWT guard.
    if (!user) {
      return true;
    }

    const slug = this.resolveSlug(request.headers);
    if (!slug) {
      // Main site: only platform-wide roles and school admins may sign in here.
      if (user.role === "SUPERADMIN" || user.role === "ADMIN") {
        return true;
      }
      throw new ForbiddenException(
        "Teachers and students must sign in from their school portal",
      );
    }

    if (user.role === "SUPERADMIN") {
      return true;
    }

    const school = await this.prisma.school.findUnique({
      where: { slug },
      select: { id: true },
    });

    if (!school || user.schoolId !== school.id) {
      throw new ForbiddenException(
        "You do not have access to this school portal",
      );
    }

    return true;
  }

  private resolveSlug(headers: Record<string, unknown>): string | null {
    const raw = headers["x-school-slug"];
    const value = Array.isArray(raw) ? raw[0] : raw;
    if (typeof value !== "string") {
      return null;
    }
    const slug = value.trim().toLowerCase();
    return slug.length > 0 ? slug : null;
  }
}
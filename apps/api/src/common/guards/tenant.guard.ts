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
 * Defense-in-depth tenant consistency check for school subdomains.
 *
 * `x-school-slug` is supplied by the browser and is therefore untrusted: it
 * can be omitted or spoofed by any client. It must never be the only control
 * protecting tenant data, so every service scopes queries by `actor.schoolId`
 * from the JWT. When a slug is supplied we verify it matches the caller's
 * school; omitting it does not elevate the request (it used to be treated as
 * "main site" and bypass the school check).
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

    // Teachers/students belong to one school portal only. Without a slug
    // there is no portal context, so their session must not be usable from
    // the main site or any other host.
    if ((user.role === "TEACHER" || user.role === "STUDENT") && !slug) {
      throw new ForbiddenException(
        "Teachers and students sign in only through their school portal. Please login to your school domain. If you do not have the link, contact your school admin and ask for it.",
      );
    }

    // No slug asserted, or a platform-wide role: services already scope data by
    // `schoolId`, so there is nothing tenant-specific to enforce here.
    if (!slug || user.role === "SUPERADMIN") {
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

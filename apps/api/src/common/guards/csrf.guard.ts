import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import type { Request } from "express";

import {
  csrfCookieName,
  csrfTokensMatch,
  schoolSlugFromRequest,
} from "../csrf.js";
import { SKIP_CSRF_KEY } from "../decorators/skip-csrf.decorator.js";

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Double-submit CSRF protection for cookie-authenticated browser flows.
 *
 * Applied globally: safe methods are ignored, and endpoints that cannot carry
 * a browser CSRF token (e.g. third-party webhooks) must opt out with
 * `@SkipCsrf()`.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const skip = this.reflector.getAllAndOverride<boolean>(SKIP_CSRF_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (skip) {
      return true;
    }

    const cookieToken =
      request.cookies?.[csrfCookieName(schoolSlugFromRequest(request))];
    const headerToken = request.get("x-csrf-token");

    if (!csrfTokensMatch(cookieToken, headerToken)) {
      throw new ForbiddenException("Invalid or missing CSRF token");
    }

    return true;
  }
}

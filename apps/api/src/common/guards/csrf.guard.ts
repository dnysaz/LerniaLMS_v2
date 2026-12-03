import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from "@nestjs/common";
import type { Request } from "express";

import { CSRF_COOKIE_NAME, csrfTokensMatch } from "../csrf.js";

/**
 * Protects cookie-authenticated endpoints (refresh/logout) against CSRF using
 * the double-submit cookie pattern.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const cookieToken = request.cookies?.[CSRF_COOKIE_NAME];
    const headerToken = request.get("x-csrf-token");

    if (!csrfTokensMatch(cookieToken, headerToken)) {
      throw new ForbiddenException("Invalid or missing CSRF token");
    }

    return true;
  }
}

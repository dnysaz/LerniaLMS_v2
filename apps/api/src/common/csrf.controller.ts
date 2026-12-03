import { Controller, Get, Header, Req, Res } from "@nestjs/common";
import type { Request, Response as ExpressResponse } from "express";

import {
  CSRF_COOKIE_NAME,
  createCsrfToken,
  csrfCookieOptions,
  isCsrfToken,
} from "./csrf.js";
import { Public } from "./decorators/public.decorator.js";

@Controller("csrf")
export class CsrfController {
  /**
   * Issues a double-submit CSRF token. The raw token is returned in the body
   * (kept in memory by the web app) and mirrored in an HttpOnly cookie.
   * Re-uses the existing token so multiple tabs stay in sync.
   */
  @Get("token")
  @Public()
  @Header("Cache-Control", "no-store, max-age=0, must-revalidate")
  getCsrfToken(
    @Req() request: Request,
    @Res({ passthrough: true }) response: ExpressResponse,
  ) {
    const existing = request.cookies?.[CSRF_COOKIE_NAME];
    const token = isCsrfToken(existing) ? existing : createCsrfToken();

    response.cookie(CSRF_COOKIE_NAME, token, csrfCookieOptions());

    return { csrfToken: token };
  }
}

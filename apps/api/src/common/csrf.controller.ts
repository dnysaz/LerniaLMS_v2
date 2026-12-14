import { Controller, Get, Header, Req, Res } from "@nestjs/common";
import type { Request, Response as ExpressResponse } from "express";

import {
  csrfCookieName,
  csrfCookieOptions,
  createCsrfToken,
  isCsrfToken,
  schoolSlugFromRequest,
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
    const cookieName = csrfCookieName(schoolSlugFromRequest(request));
    const existing = request.cookies?.[cookieName];
    const token = isCsrfToken(existing) ? existing : createCsrfToken();

    response.cookie(cookieName, token, csrfCookieOptions());

    return { csrfToken: token };
  }
}

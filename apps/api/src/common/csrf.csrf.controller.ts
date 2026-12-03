import { Controller, Get, Header, Req, Res } from "@nestjs/common";
import type { Request, Response as ExpressResponse } from "express";
import csurf from "csurf";

import { Public } from "./decorators/public.decorator.js";

const csrfProtection = csurf({ cookie: true });

@Controller("csrf")
export class CsrfController {
  @Get("token")
  @Public()
  @Header("Cache-Control", "no-store, max-age=0, must-revalidate")
  getCsrfToken(@Req() request: Request, @Res() response: ExpressResponse) {
    csrfProtection(request, response, (err: unknown) => {
      if (err) {
        const message =
          err instanceof Error ? err.message : "Failed to create CSRF token";
        return response.status(500).json({ error: message });
      }

      return response.json({ csrfToken: request.csrfToken() });
    });
  }
}

import {
  HttpException,
  HttpStatus,
  Injectable,
  type ExecutionContext,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerLimitDetail,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from "@nestjs/throttler";
import type { Response } from "express";

import { PlatformConfigService } from "../../modules/settings/platform-config.service.js";

/**
 * Throttler guard that honours the `apiRateLimit` platform setting.
 *
 * Turning the setting off disables request rate limiting entirely (useful
 * during maintenance windows or load tests); turning it back on restores the
 * limits immediately.
 */
@Injectable()
export class PlatformThrottlerGuard extends ThrottlerGuard {
  constructor(
    @InjectThrottlerOptions() options: ThrottlerModuleOptions,
    @InjectThrottlerStorage() storageService: ThrottlerStorage,
    reflector: Reflector,
    private readonly platform: PlatformConfigService,
  ) {
    super(options, storageService, reflector);
  }

  override async canActivate(context: ExecutionContext): Promise<boolean> {
    if (!(await this.platform.getBoolean("apiRateLimit", true))) {
      return true;
    }
    return super.canActivate(context);
  }

  /**
   * Include an absolute retry time in 429 responses so the login screen can
   * show a countdown that stays accurate after a page reload. The throttler
   * already knows exactly when the window expires (`timeToExpire` /
   * `timeToBlockExpire`), so the client never has to guess it.
   */
  override async throwThrottlingException(
    context: ExecutionContext,
    detail: ThrottlerLimitDetail,
  ): Promise<void> {
    // In @nestjs/throttler v6 these fields are already delta SECONDS — the
    // library writes them straight into Retry-After. Multiplying by 1000 here
    // would turn a 5-minute window into 300 milliseconds.
    const remainingSeconds = Math.max(
      0,
      detail.isBlocked ? detail.timeToBlockExpire : detail.timeToExpire,
    );
    const retryAfterSeconds = Math.ceil(remainingSeconds);

    const response = context.switchToHttp().getResponse<Response>();
    response.header("Retry-After", String(retryAfterSeconds));

    throw new HttpException(
      {
        statusCode: HttpStatus.TOO_MANY_REQUESTS,
        message: "Too many requests. Please try again shortly.",
        error: "Too Many Requests",
        code: "RATE_LIMITED",
        retryAt: new Date(Date.now() + retryAfterSeconds * 1000).toISOString(),
        retryAfterSeconds,
      },
      HttpStatus.TOO_MANY_REQUESTS,
    );
  }
}

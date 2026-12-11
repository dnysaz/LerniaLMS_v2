import { ExecutionContext, Injectable } from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import {
  InjectThrottlerOptions,
  InjectThrottlerStorage,
  ThrottlerGuard,
  type ThrottlerModuleOptions,
  type ThrottlerStorage,
} from "@nestjs/throttler";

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
}

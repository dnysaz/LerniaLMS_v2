import { Global, Module } from "@nestjs/common";

import { PlatformConfigService } from "./platform-config.service.js";

/**
 * Kept separate from SettingsModule so runtime consumers (auth, audit, mail,
 * throttling) can inject the platform settings reader without importing the
 * settings controller's dependencies and creating a module cycle.
 */
@Global()
@Module({
  providers: [PlatformConfigService],
  exports: [PlatformConfigService],
})
export class PlatformConfigModule {}

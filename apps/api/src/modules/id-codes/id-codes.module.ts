import { Module } from "@nestjs/common";

import { IdCodesController } from "./id-codes.controller.js";
import { IdCodeService } from "./id-codes.service.js";

@Module({
  controllers: [IdCodesController],
  providers: [IdCodeService],
  exports: [IdCodeService],
})
export class IdCodesModule {}

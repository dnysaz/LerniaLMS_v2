import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";

import { BoardController } from "./board.controller.js";
import { BoardService } from "./board.service.js";

@Module({
  imports: [AuditModule],
  controllers: [BoardController],
  providers: [BoardService],
})
export class BoardModule {}

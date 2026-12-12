import { Module } from "@nestjs/common";

import { AuditModule } from "../audit/audit.module.js";
import { AuthModule } from "../auth/auth.module.js";
import { IdCodesModule } from "../id-codes/id-codes.module.js";
import { MailModule } from "../mail/mail.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";

import { UsersController } from "./users.controller.js";
import { UsersService } from "./users.service.js";

@Module({
  imports: [AuditModule, NotificationsModule, MailModule, AuthModule, IdCodesModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}

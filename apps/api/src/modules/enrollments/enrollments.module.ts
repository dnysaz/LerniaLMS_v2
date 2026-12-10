import { Module } from "@nestjs/common";
import { AuditModule } from "../audit/audit.module.js";

import { CertificatesModule } from "../certificates/certificates.module.js";
import { NotificationsModule } from "../notifications/notifications.module.js";
import { EnrollmentsController } from "./enrollments.controller.js";
import { EnrollmentsService } from "./enrollments.service.js";

@Module({
  imports: [AuditModule, CertificatesModule, NotificationsModule],
  controllers: [EnrollmentsController],
  providers: [EnrollmentsService],
  exports: [EnrollmentsService],
})
export class EnrollmentsModule {}

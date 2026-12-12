import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_FILTER, APP_GUARD } from "@nestjs/core";
import { ThrottlerModule } from "@nestjs/throttler";

import { AllExceptionsFilter } from "./common/filters/all-exceptions.filter.js";
import { CsrfController } from "./common/csrf.controller.js";
import { CsrfGuard } from "./common/guards/csrf.guard.js";
import { PlatformThrottlerGuard } from "./common/guards/platform-throttler.guard.js";
import { JwtAuthGuard } from "./common/guards/jwt-auth.guard.js";
import { RolesGuard } from "./common/guards/roles.guard.js";
import { TenantGuard } from "./common/guards/tenant.guard.js";
import { validateEnv } from "./config/env.js";
import { AuthModule } from "./modules/auth/auth.module.js";
import { HealthModule } from "./modules/health/health.module.js";
import { SchoolsModule } from "./modules/schools/schools.module.js";
import { SubscriptionsModule } from "./modules/subscriptions/subscriptions.module.js";
import { TodosModule } from "./modules/todos/todos.module.js";
import { PaymentsModule } from "./modules/payments/payments.module.js";
import { AnalyticsModule } from "./modules/analytics/analytics.module.js";
import { PlatformConfigModule } from "./modules/settings/platform-config.module.js";
import { SettingsModule } from "./modules/settings/settings.module.js";
import { LessonsModule } from "./modules/lessons/lessons.module.js";
import { InvoicesModule } from "./modules/invoices/invoices.module.js";
import { SubmissionsModule } from "./modules/submissions/submissions.module.js";
import { PlansModule } from "./modules/plans/plans.module.js";
import { AssignmentsModule } from "./modules/assignments/assignments.module.js";
import { QuizzesModule } from "./modules/quizzes/quizzes.module.js";
import { AttendanceModule } from "./modules/attendance/attendance.module.js";
import { CoursesModule } from "./modules/courses/courses.module.js";
import { AnnouncementsModule } from "./modules/announcements/announcements.module.js";
import { ClassesModule } from "./modules/classes/classes.module.js";
import { ClassSessionsModule } from "./modules/class-sessions/class-sessions.module.js";
import { BoardModule } from "./modules/board/board.module.js";
import { UsersModule } from "./modules/users/users.module.js";
import { IdCodesModule } from "./modules/id-codes/id-codes.module.js";
import { CustomPricingModule } from "./modules/custom-pricing/custom-pricing.module.js";
import { PrismaModule } from "./prisma/prisma.module.js";
import { NotificationsModule } from "./modules/notifications/notifications.module.js";
import { SearchModule } from "./modules/search/search.module.js";
import { ReportsModule } from "./modules/reports/reports.module.js";
import { StorageModule } from "./modules/storage/storage.module.js";
import { EnrollmentsModule } from "./modules/enrollments/enrollments.module.js";
import { CertificatesModule } from "./modules/certificates/certificates.module.js";
import { AuditModule } from "./modules/audit/audit.module.js";
import { ContactModule } from "./modules/contact/contact.module.js";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      cache: true,
      validate: validateEnv,
    }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PrismaModule,
    HealthModule,
    AuthModule,
    AnalyticsModule,
    PlatformConfigModule,
    SettingsModule,
    LessonsModule,
    InvoicesModule,
    SubmissionsModule,
    PlansModule,
    AssignmentsModule,
    QuizzesModule,
    AttendanceModule,
    TodosModule,
    PaymentsModule,
    CoursesModule,
    AnnouncementsModule,
    ClassesModule,
    ClassSessionsModule,
    BoardModule,
    UsersModule,
    IdCodesModule,
    SchoolsModule,
    CustomPricingModule,
    SubscriptionsModule,
    NotificationsModule,
    SearchModule,
    ReportsModule,
    StorageModule,
    EnrollmentsModule,
    CertificatesModule,
    AuditModule,
    ContactModule,
  ],
  controllers: [CsrfController],
  providers: [
    // Request-scoped guard dependency (CsrfGuard reads Reflector) plus global
    // enforcement below. Mutating routes are CSRF-protected by default; only
    // genuine third-party webhooks should opt out with @SkipCsrf().
    CsrfGuard,
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
    { provide: APP_GUARD, useClass: PlatformThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_GUARD, useClass: TenantGuard },
    { provide: APP_GUARD, useClass: CsrfGuard },
  ],
})
export class AppModule {}

import { createHash, randomBytes } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
  Optional,
  UnauthorizedException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import type { UserProfile } from "@lernialms/shared";
import { Prisma } from "@prisma/client";
import bcrypt from "bcryptjs";

import type {
  JwtPayload,
  SessionMeta,
} from "../../common/types/authenticated-user.js";
import { normalizeAvatarUrl } from "../../common/safe-url.js";
import {
  RESERVED_SCHOOL_SLUGS,
  slugCandidates,
  slugifySchoolName,
} from "../../common/utils/slug.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { MailService } from "../mail/mail.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import { PlatformConfigService } from "../settings/platform-config.service.js";
import {
  logAccountLocked,
  logLoginBlocked,
  logLoginFailed,
  logLoginSuccess,
  logLogout,
  logPasswordChanged,
  logTokenRefresh,
  logTokenReuseDetected,
} from "../../common/security-events.js";
import { toUserProfile, type UserWithSchool } from "./auth.mapper.js";
import type { ChangePasswordDto } from "./dto/change-password.dto.js";
import type { LoginDto } from "./dto/login.dto.js";
import type { RegisterDto } from "./dto/register.dto.js";
import type { UpdateProfileDto } from "./dto/update-profile.dto.js";

const PASSWORD_ROUNDS = 12;
const DAY_MS = 24 * 60 * 60 * 1000;
const EMAIL_VERIFICATION_TTL_MS = DAY_MS;
const PASSWORD_RESET_TTL_MS = 60 * 60 * 1000;

// Account lockout settings
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 15 * 60 * 1000; // 15 minutes
const FAILED_ATTEMPT_WINDOW_MS = 60 * 60 * 1000; // 1 hour window

// Password history settings
const PASSWORD_HISTORY_LIMIT = 5;

export type IssuedSession = {
  accessToken: string;
  refreshToken: string;
  refreshMaxAgeMs: number;
  user: UserProfile;
};

export type RegisteredSession = IssuedSession & {
  verificationEmailPending: boolean;
};

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    private readonly mail: MailService,
    @Optional() private readonly audit?: AuditService,
    @Optional() private readonly platform?: PlatformConfigService,
    @Optional() private readonly notifications?: NotificationsService,
  ) {}

  async register(
    dto: RegisterDto,
    meta: SessionMeta,
  ): Promise<RegisteredSession> {
    if (
      this.platform &&
      !(await this.platform.getBoolean("allowSelfRegistration", true))
    ) {
      throw new ForbiddenException(
        "New school registration is currently closed. Please contact support.",
      );
    }

    const email = dto.email.trim().toLowerCase();

    // A platform admin address must stay unique so main-site login is
    // unambiguous. Teachers/students may reuse the address elsewhere.
    const existing = await this.prisma.user.findFirst({
      where: { email, role: { in: ["ADMIN", "SUPERADMIN"] } },
      select: { id: true },
    });
    if (existing) {
      // Generic message to prevent email enumeration
      throw new ConflictException(
        "If an account exists for that email, the registration request was received. Please check your inbox for further instructions.",
      );
    }

    await this.assertPasswordStrength(dto.password, email);
    const passwordHash = await bcrypt.hash(dto.password, PASSWORD_ROUNDS);
    // New schools start on the free plan until they buy a package.
    const freePlan = await this.prisma.plan.findFirst({
      where: { pricePerStudent: 0 },
      orderBy: { createdAt: "asc" },
      select: { id: true },
    });
    // Retry with a fresh slug if a concurrent registration took the
    // candidate between the availability check and the insert.
    for (let attempt = 0; attempt < 3; attempt += 1) {
      const slug = await this.uniqueSchoolSlug(dto.schoolName);
    try {
      const user = await this.prisma.$transaction(async (tx) => {
        const school = await tx.school.create({
          data: { name: dto.schoolName.trim(), slug },
        });

        // Create default school settings
        await tx.schoolSetting.createMany({
          data: [
            { schoolId: school.id, key: "schoolName", value: dto.schoolName.trim() },
            { schoolId: school.id, key: "address", value: "" },
            { schoolId: school.id, key: "bio", value: "" },
            { schoolId: school.id, key: "city", value: "" },
            { schoolId: school.id, key: "email", value: email },
            { schoolId: school.id, key: "phone", value: "" },
            { schoolId: school.id, key: "academicYear", value: "2026/2027" },
            { schoolId: school.id, key: "semester", value: "Ganjil" },
            { schoolId: school.id, key: "attendanceEmail", value: "true" },
            { schoolId: school.id, key: "assignmentReminders", value: "true" },
            { schoolId: school.id, key: "schoolNews", value: "false" },
            { schoolId: school.id, key: "forcePasswordChange", value: "true" },
            { schoolId: school.id, key: "twoFactorLogin", value: "false" },
          ],
        });

        if (freePlan) {
          await tx.subscription.create({
            data: {
              schoolId: school.id,
              planId: freePlan.id,
              status: "ACTIVE",
              startedAt: new Date(),
            },
          });
        }

        return tx.user.create({
          data: {
            email,
            name: dto.name.trim(),
            passwordHash,
            role: "ADMIN",
            status: "ACTIVE",
            preferredLocale: dto.preferredLocale ?? "id",
            schoolId: school.id,
            emailVerifiedAt: null,
            lastLoginAt: new Date(),
            lastSeenAt: new Date(),
          },
          include: { school: true, class: { select: { id: true, name: true } } },
        });
      });

      await this.audit?.record({
        actorId: user.id,
        schoolId: user.schoolId ?? null,
        action: "CREATE",
        entity: "user",
        entityId: user.id,
        after: { name: user.name, email: user.email, schoolName: user.school?.name ?? null },
        metadata: { source: "auth.register", actorName: user.name, actorEmail: user.email },
      }).catch(() => undefined);

      const session = await this.issueSession(user, meta);
      const verificationSent = await this.sendVerificationEmail(user);

      return {
        ...session,
        verificationEmailPending: !verificationSent,
      };
    } catch (error) {
        const target = (
          error as { meta?: { target?: unknown } } | null
        )?.meta?.target;
        const targetFields = Array.isArray(target) ? target.map(String) : [];
        const isUniqueViolation =
          error instanceof Prisma.PrismaClientKnownRequestError &&
          error.code === "P2002";

        if (
          isUniqueViolation &&
          targetFields.some((field) => field.includes("slug")) &&
          attempt < 2
        ) {
          continue;
        }

        if (isUniqueViolation) {
          throw new ConflictException(
            targetFields.some((field) => field.includes("email"))
              ? "Email is already registered"
              : "Email or school already registered",
          );
        }

        throw error;
      }
    }

    throw new ConflictException("Email or school already registered");
  }

  async login(dto: LoginDto, meta: SessionMeta): Promise<IssuedSession> {
    const email = dto.email.trim().toLowerCase();
    // One address can own several accounts (for example the free plan's
    // admin is also its only teacher), so pick the account that matches the
    // login surface: admin on the main site, teacher/student on a school
    // subdomain, narrowed further by the role of the form being used.
    const user = await this.prisma.user.findFirst({
      where: meta.schoolSlug
        ? {
            email,
            school: { slug: meta.schoolSlug },
            ...(dto.role
              ? { role: dto.role }
              : { role: { in: ["TEACHER", "STUDENT"] } }),
          }
        : { email, role: { in: ["ADMIN", "SUPERADMIN"] } },
      include: { school: true, class: { select: { id: true, name: true } } },
      orderBy: { createdAt: "asc" },
    }) ??
      // No admin account for this address on the main site: fall back to any
      // role so the portal guidance below still explains where to sign in.
      (meta.schoolSlug
        ? null
        : await this.prisma.user.findFirst({
            where: { email },
            include: { school: true, class: { select: { id: true, name: true } } },
            orderBy: { createdAt: "asc" },
          }));

    if (!user?.passwordHash) {
      logLoginFailed(email, meta.ip, meta.userAgent, { reason: "unknown_user_or_no_password" });
      throw new UnauthorizedException("Invalid email or password");
    }

    // Check if account is locked
    if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
      const remainingMs = user.lockedUntil.getTime() - Date.now();
      const remainingMinutes = Math.ceil(remainingMs / 60000);
      logLoginBlocked(email, remainingMinutes, meta.ip, meta.userAgent);
      throw new ForbiddenException({
        message: `Account is locked due to too many failed login attempts. Please try again in ${remainingMinutes} minute(s).`,
        error: "Forbidden",
        code: "ACCOUNT_LOCKED",
        // Absolute time keeps the client countdown correct across reloads.
        retryAt: user.lockedUntil.toISOString(),
        retryAfterSeconds: Math.ceil(remainingMs / 1000),
      });
    }

    const passwordMatches = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );

    if (!passwordMatches) {
      // Track failed login attempt
      await this.recordFailedLogin(user.id, user.failedLoginAttempts);
      const nextAttempts = user.failedLoginAttempts + 1;
      const threshold = await this.maxLoginAttempts();
      logLoginFailed(email, meta.ip, meta.userAgent, {
        reason: "bad_password",
        attempts: nextAttempts,
        locked: nextAttempts >= threshold,
      });
      throw new UnauthorizedException("Invalid email or password");
    }

    if (user.status === "GRADUATED") {
      throw new ForbiddenException(
        "This student has graduated. Contact your school admin.",
      );
    }

    if (user.status === "SUSPENDED") {
      throw new ForbiddenException(
        "Account deactivated. Contact your school admin.",
      );
    }

    // Accounts must confirm their email before they can sign in. Registration
    // creates an unverified administrator, so without this check a brand-new
    // school could use the platform before the owner confirmed the address.
    if (!user.emailVerifiedAt) {
      throw new ForbiddenException(
        "Please verify your email before signing in.",
      );
    }

    // Enforce where each role may sign in. The main site (no school slug) is
    // reserved for platform admins and school admins; teachers and students
    // must use their school subdomain, and only for their own school.
    if (meta.schoolSlug) {
      if (user.role !== "TEACHER" && user.role !== "STUDENT") {
        throw new ForbiddenException(
          "This portal is for teachers and students only",
        );
      }
      if (user.school?.slug !== meta.schoolSlug) {
        throw new ForbiddenException(
          "You do not belong to this school portal",
        );
      }
    } else if (user.role !== "SUPERADMIN" && user.role !== "ADMIN") {
      const domain =
        this.config.get<string>("SCHOOL_PORTAL_DOMAIN") ?? "lernialms.com";
      const portal = user.school?.slug
        ? `https://${user.school.slug}.${domain}`
        : "your school domain";
      throw new ForbiddenException(
        `Teachers and students sign in only through their school portal. Please login to your school domain: ${portal}. If you do not have the link, contact your school admin and ask for it.`,
      );
    }

    // Reset failed login attempts on successful login
    const now = new Date();
    const updated = await this.prisma.user.update({
      where: { id: user.id },
      data: {
        lastLoginAt: now,
        lastSeenAt: now,
        failedLoginAttempts: 0,
        lockedUntil: null,
        lastFailedLogin: null,
        ...(user.status === "INVITED" ? { status: "ACTIVE" } : {}),
      },
      include: { school: true, class: { select: { id: true, name: true } } },
    });

    logLoginSuccess(
      updated.id,
      updated.email,
      updated.role,
      updated.schoolId ?? undefined,
      meta.ip,
      meta.userAgent,
    );

    return this.issueSession(updated, meta);
  }

  /**
   * Record a failed login attempt and lock the account if threshold is reached
   */
  private async recordFailedLogin(
    userId: string,
    currentAttempts: number,
  ): Promise<void> {
    const now = new Date();
    const newAttempts = currentAttempts + 1;

    const updateData: {
      failedLoginAttempts: number;
      lastFailedLogin: Date;
      lockedUntil?: Date;
    } = {
      failedLoginAttempts: newAttempts,
      lastFailedLogin: now,
    };

    // Lock account if max attempts reached
    if (newAttempts >= (await this.maxLoginAttempts())) {
      updateData.lockedUntil = new Date(now.getTime() + LOCKOUT_DURATION_MS);
    }

    await this.prisma.user.update({
      where: { id: userId },
      data: updateData,
    });
  }

  async refresh(rawToken: string, meta: SessionMeta): Promise<IssuedSession> {
    const tokenHash = this.hashToken(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: { include: { school: true, class: { select: { id: true, name: true } } } } },
    });

    if (!stored) {
      throw new UnauthorizedException(
        "Session has expired. Please sign in again.",
      );
    }

    if (stored.expiresAt.getTime() <= Date.now()) {
      throw new UnauthorizedException(
        "Session has expired. Please sign in again.",
      );
    }

    // A rotated refresh token must never be used twice. Seeing one again means
    // the token was likely stolen, so revoke every session for that user.
    if (stored.revokedAt) {
      await this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      logTokenReuseDetected(stored.userId, stored.user.email, meta.ip);

      throw new UnauthorizedException(
        "This session is no longer valid. Please sign in again.",
      );
    }

    if (stored.user.status === "GRADUATED") {
      throw new ForbiddenException(
        "This student has graduated. Contact your school admin.",
      );
    }

    if (stored.user.status === "SUSPENDED") {
      throw new ForbiddenException(
        "Account deactivated. Contact your school admin.",
      );
    }

    if (!stored.user.emailVerifiedAt) {
      throw new ForbiddenException(
        "Please verify your email before signing in.",
      );
    }

    // Teachers/students may only renew a session on their own school
    // subdomain. Without this check, a refresh cookie issued there could be
    // replayed from the main site and keep the teacher/student session
    // alive outside their portal.
    if (
      stored.user.role === "TEACHER" ||
      stored.user.role === "STUDENT"
    ) {
      const domain =
        this.config.get<string>("SCHOOL_PORTAL_DOMAIN") ?? "lernialms.com";
      const portal = stored.user.school?.slug
        ? `https://${stored.user.school.slug}.${domain}`
        : "your school domain";
      if (!meta.schoolSlug || stored.user.school?.slug !== meta.schoolSlug) {
        throw new ForbiddenException(
          `Teachers and students sign in only through their school portal. Please login to your school domain: ${portal}. If you do not have the link, contact your school admin and ask for it.`,
        );
      }
    } else if (
      meta.schoolSlug &&
      stored.user.role !== "SUPERADMIN"
    ) {
      // Admins renew only on the main site, never on a school subdomain.
      if (stored.user.role !== "ADMIN") {
        throw new ForbiddenException(
          "This portal is for teachers and students only",
        );
      }
      throw new ForbiddenException(
        "Please login on the main site",
      );
    }

    const revoked = await this.prisma.refreshToken.updateMany({
      where: { id: stored.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (revoked.count === 0) {
      throw new UnauthorizedException(
        "Session has expired. Please sign in again.",
      );
    }

    logTokenRefresh(
      stored.user.id,
      stored.user.email,
      stored.user.role,
      stored.user.schoolId ?? undefined,
      meta.ip,
    );

    await this.prisma.user.update({
      where: { id: stored.user.id },
      data: { lastSeenAt: new Date() },
    }).catch(() => undefined);

    return this.issueSession(stored.user, meta);
  }

  async logout(rawToken: string): Promise<void> {
    if (!rawToken) {
      return;
    }

    const tokenHash = this.hashToken(rawToken);
    const stored = await this.prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    await this.prisma.refreshToken.updateMany({
      where: { tokenHash, revokedAt: null },
      data: { revokedAt: new Date() },
    });

    if (stored?.user) {
      logLogout(stored.user.id, stored.user.email, undefined);
    }
  }

  async verifyEmail(
    rawToken: string,
  ): Promise<{ email: string; verified: boolean }> {
    const stored = await this.prisma.authToken.findUnique({
      where: { tokenHash: this.hashToken(rawToken) },
      include: { user: true },
    });

    if (
      !stored ||
      stored.type !== "EMAIL_VERIFICATION" ||
      stored.usedAt ||
      stored.expiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        "This confirmation link is invalid or has expired. Request a new one.",
      );
    }

    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.authToken.update({
        where: { id: stored.id },
        data: { usedAt: now },
      }),
      this.prisma.authToken.updateMany({
        where: {
          userId: stored.userId,
          type: "EMAIL_VERIFICATION",
          usedAt: null,
        },
        data: { usedAt: now },
      }),
      this.prisma.user.update({
        where: { id: stored.userId },
        data: { emailVerifiedAt: stored.user.emailVerifiedAt ?? now },
      }),
    ]);

    return { email: stored.user.email, verified: true };
  }

  async resendVerification(
    userId: string,
  ): Promise<{ sent: boolean; alreadyVerified: boolean }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (user.emailVerifiedAt) {
      return { sent: false, alreadyVerified: true };
    }

    return {
      sent: await this.sendVerificationEmail(user),
      alreadyVerified: false,
    };
  }

  async resendVerificationByEmail(
    rawEmail: string,
  ): Promise<{ message: string }> {
    const email = rawEmail.trim().toLowerCase();
    // Same generic answer as the password-reset request so this endpoint
    // cannot be used to check which addresses are registered or verified.
    const response = {
      message:
        "If an account exists for that email and still needs confirmation, a confirmation link is on its way.",
    };

    const users = await this.prisma.user.findMany({
                where: {
            email,
            status: { notIn: ["SUSPENDED", "GRADUATED"] },
            emailVerifiedAt: null,
          },
    });

    for (const user of users) {
      await this.sendVerificationEmail(user);
    }

    return response;
  }

  async requestPasswordReset(rawEmail: string): Promise<{ message: string }> {
    const email = rawEmail.trim().toLowerCase();
    // The same answer is returned for unknown addresses so the endpoint cannot
    // be used to check which emails are registered.
    const response = {
      message:
        "If an account exists for that email, the reset request was sent. School accounts are reset by the school admin.",
    };

    // Accounts may share an address, so let each of them reset its own
    // password; only the link the owner actually opens is consumed.
    const users = await this.prisma.user.findMany({
      where: { email, status: { notIn: ["SUSPENDED", "GRADUATED"] } },
      select: { id: true, role: true, schoolId: true, name: true },
    });

    for (const user of users) {
      // Teacher and student addresses are generated by Lernia and have no
      // inbox. Send the request to the school admin, who resets the password
      // from the Teachers or Students page.
      if (user.role === "TEACHER" || user.role === "STUDENT") {
        if (!user.schoolId || !this.notifications) continue;

        await this.notifications.notifyAdmins(user.schoolId, {
          type: "password_reset_request",
          title: "Password reset requested",
          body: `${user.name} forgot their password. Reset it from the ${user.role === "TEACHER" ? "Teachers" : "Students"} page.`,
          link: user.role === "TEACHER" ? "/app/teachers" : "/app/students",
        });
        continue;
      }

      await this.sendPasswordResetLink(user.id);
    }

    return response;
  }

  async resetPasswordWithToken(
    rawToken: string,
    newPassword: string,
  ): Promise<{ email: string }> {
    const stored = await this.prisma.authToken.findUnique({
      where: { tokenHash: this.hashToken(rawToken) },
      include: { user: true },
    });

    if (
      !stored ||
      stored.type !== "PASSWORD_RESET" ||
      stored.usedAt ||
      stored.expiresAt.getTime() <= Date.now()
    ) {
      throw new BadRequestException(
        "This reset link is invalid or has expired. Request a new one.",
      );
    }

    await this.assertPasswordStrength(newPassword, stored.user.email);

    if (
      stored.user.passwordHash &&
      (await bcrypt.compare(newPassword, stored.user.passwordHash))
    ) {
      throw new BadRequestException(
        "New password must be different from the current password.",
      );
    }

    await this.checkPasswordHistory(stored.userId, newPassword);

    const passwordHash = await bcrypt.hash(newPassword, PASSWORD_ROUNDS);
    const now = new Date();

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: stored.userId },
        data: {
          passwordHash,
          mustChangePassword: false,
          emailVerifiedAt: stored.user.emailVerifiedAt ?? now,
        },
      }),
      this.prisma.passwordHistory.create({
        data: { userId: stored.userId, passwordHash },
      }),
      this.prisma.authToken.update({
        where: { id: stored.id },
        data: { usedAt: now },
      }),
      this.prisma.authToken.updateMany({
        where: {
          userId: stored.userId,
          type: "PASSWORD_RESET",
          usedAt: null,
        },
        data: { usedAt: now },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: stored.userId, revokedAt: null },
        data: { revokedAt: now },
      }),
    ]);

    await this.prunePasswordHistory(stored.userId);

    return { email: stored.user.email };
  }

  /** Creates a single-use reset token and emails the link to the user. */
  async sendPasswordResetLink(
    userId: string,
  ): Promise<{ sent: boolean; error: string | null }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    await this.prisma.authToken.deleteMany({
      where: { userId, type: "PASSWORD_RESET", usedAt: null },
    });

    const rawToken = randomBytes(32).toString("base64url");

    await this.prisma.authToken.create({
      data: {
        userId,
        type: "PASSWORD_RESET",
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
      },
    });

    const delivery = await this.mail.sendPasswordResetLink({
      to: user.email,
      name: user.name,
      url: this.actionUrl("/reset-password", rawToken),
    });

    return { sent: delivery.sent, error: delivery.error ?? null };
  }

  private async sendVerificationEmail(user: {
    id: string;
    email: string;
    name: string;
  }): Promise<boolean> {
    await this.prisma.authToken.deleteMany({
      where: { userId: user.id, type: "EMAIL_VERIFICATION", usedAt: null },
    });

    const rawToken = randomBytes(32).toString("base64url");

    await this.prisma.authToken.create({
      data: {
        userId: user.id,
        type: "EMAIL_VERIFICATION",
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
      },
    });

    const delivery = await this.mail.sendEmailVerification({
      to: user.email,
      name: user.name,
      url: this.actionUrl("/verify-email", rawToken),
    });

    return delivery.sent;
  }

  private actionUrl(path: string, token: string): string {
    const base = (
      this.config.get<string>("WEB_URL") ?? "http://localhost:3000"
    ).replace(/\/$/, "");

    return `${base}${path}?token=${encodeURIComponent(token)}`;
  }

  async me(userId: string): Promise<UserProfile> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { school: true, class: { select: { id: true, name: true } } },
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return toUserProfile(user);
  }

  async heartbeat(userId: string): Promise<{ ok: true; lastSeenAt: string }> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, status: true, emailVerifiedAt: true },
    });

    if (!user || user.status === "SUSPENDED" || user.status === "GRADUATED") {
      throw new UnauthorizedException("User for this session was not found");
    }
    if (!user.emailVerifiedAt) {
      throw new UnauthorizedException("User for this session was not found");
    }

    const lastSeenAt = new Date();
    await this.prisma.user.update({
      where: { id: userId },
      data: { lastSeenAt },
    });
    return { ok: true, lastSeenAt: lastSeenAt.toISOString() };
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
  ): Promise<UserProfile> {
    const data: Prisma.UserUpdateInput = {};

    if (dto.name !== undefined) {
      data.name = dto.name.trim();
    }

    if (dto.avatarUrl !== undefined) {
      data.avatarUrl = normalizeAvatarUrl(dto.avatarUrl);
    }
    if (dto.phone !== undefined) {
      data.phone = dto.phone?.trim() || null;
    }
    if (dto.bio !== undefined) {
      data.bio = dto.bio?.trim() || null;
    }
    if (dto.address !== undefined) {
      data.address = dto.address?.trim() || null;
    }
    if (dto.parentName !== undefined) {
      data.parentName = dto.parentName?.trim() || null;
    }
    if (dto.previousSchool !== undefined) {
      data.previousSchool = dto.previousSchool?.trim() || null;
    }
    if (dto.entryYear !== undefined) {
      data.entryYear = dto.entryYear;
    }
    if (dto.preferredLocale !== undefined) {
      data.preferredLocale = dto.preferredLocale;
    }

    const existing = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        name: true,
        phone: true,
        bio: true,
        address: true,
        parentName: true,
        previousSchool: true,
        entryYear: true,
        preferredLocale: true,
        avatarUrl: true,
      },
    });

    const user = await this.prisma.user.update({
      where: { id: userId },
      data,
      include: { school: true, class: { select: { id: true, name: true } } },
    });

    if (user.role === "ADMIN") {
      const existingRecord = existing as unknown as Record<string, unknown> | null;
      const userRecord = user as unknown as Record<string, unknown>;
      const before: Record<string, unknown> = { name: existingRecord?.name ?? null };
      const after: Record<string, unknown> = { name: user.name };
      for (const key of Object.keys(data)) {
        const beforeValue = existingRecord?.[key] ?? null;
        const afterValue = userRecord[key] ?? null;
        if (JSON.stringify(beforeValue) !== JSON.stringify(afterValue)) {
          before[key] = beforeValue;
          after[key] = afterValue;
        }
      }
      await this.audit?.record({
        actorId: user.id,
        schoolId: user.schoolId ?? null,
        action: "UPDATE",
        entity: "user_profile",
        entityId: user.id,
        before,
        after,
        metadata: { source: "auth.updateProfile", actorName: user.name },
      });
    }

    return toUserProfile(user);
  }

  async deleteProfile(userId: string, password: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    const passwordMatches =
      user.passwordHash !== null &&
      (await bcrypt.compare(password, user.passwordHash));

    if (!passwordMatches) {
      throw new UnauthorizedException("Password is incorrect");
    }

    // A paid school must keep at least one admin, so the last admin has to
    // hand over ownership first. A free-plan school only allows one admin, so
    // its owner is permitted to delete the account, which deletes the school
    // and all of its data with it.
    let deleteSchool = false;
    if (user.role === "ADMIN" && user.schoolId) {
      const adminCount = await this.prisma.user.count({
        where: { schoolId: user.schoolId, role: "ADMIN" },
      });

      if (adminCount <= 1) {
        const subscription = await this.prisma.subscription.findUnique({
          where: { schoolId: user.schoolId },
          include: { plan: true },
        });
        const isFreePlan =
          !subscription || subscription.plan.pricePerStudent === 0;

        if (!isFreePlan) {
          throw new BadRequestException(
            "You are the last admin of this school. Add another admin before deleting your account.",
          );
        }

        deleteSchool = true;
      }
    }

    if (user.role === "ADMIN") {
      await this.audit?.record({
        // The school row (and its cascaded audit rows) disappears below, so
        // keep this record at platform level when the school is deleted.
        actorId: user.id,
        schoolId: deleteSchool ? null : user.schoolId ?? null,
        action: "DELETE",
        entity: deleteSchool ? "school" : "user",
        entityId: deleteSchool ? user.schoolId : user.id,
        before: { name: user.name, email: user.email },
        metadata: {
          source: "auth.deleteProfile",
          actorName: user.name,
          actorEmail: user.email,
          actorRole: user.role,
          schoolDeleted: deleteSchool,
        },
      });
    }

    await this.prisma.$transaction([
      this.prisma.refreshToken.deleteMany({ where: { userId } }),
      deleteSchool && user.schoolId
        ? this.prisma.school.delete({ where: { id: user.schoolId } })
        : this.prisma.user.delete({ where: { id: userId } }),
    ]);
  }

  private async maxLoginAttempts(): Promise<number> {
    const value = await this.platform?.getNumber("maxLoginAttempts", MAX_FAILED_ATTEMPTS);
    return Math.min(Math.max(value ?? MAX_FAILED_ATTEMPTS, 3), 20);
  }

  /** Access-token lifetime, driven by the platform session timeout setting. */
  private async accessTokenTtlSeconds(): Promise<number> {
    const fallbackMinutes =
      this.config.get<number>("JWT_ACCESS_TTL_SECONDS") ?? 15 * 60;
    const minutes = await this.platform?.getNumber(
      "sessionTimeoutMinutes",
      Math.round(fallbackMinutes / 60),
    );
    return Math.min(Math.max((minutes ?? 15) * 60, 60), 480 * 60);
  }

  private async assertPasswordStrength(password: string, email?: string): Promise<void> {
    const hasLetter = /[A-Za-z]/.test(password);
    const hasNumber = /[0-9]/.test(password);
    const localPart = (email ?? "").split("@")[0]?.toLowerCase() ?? "";
    const lower = password.toLowerCase();

    if (!hasLetter || !hasNumber) {
      throw new BadRequestException(
        "Password must contain at least one letter and one number.",
      );
    }

    // Optional hardening: mixed case on top of the baseline letter + number
    // rule (the DTOs already require 10 characters everywhere).
    const strict =
      this.platform !== undefined &&
      (await this.platform.getBoolean("enforceStrongPassword", false));
    if (strict && !(/[a-z]/.test(password) && /[A-Z]/.test(password))) {
      throw new BadRequestException(
        "Password must contain both uppercase and lowercase letters.",
      );
    }

    if (localPart.length >= 3 && lower.includes(localPart)) {
      throw new BadRequestException(
        "Password must not contain your email address.",
      );
    }

    if (await this.isBreachedPassword(password)) {
      throw new BadRequestException(
        "This password has appeared in a data breach. Please choose a different password.",
      );
    }
  }

  private async isBreachedPassword(password: string): Promise<boolean> {
    const mode = (this.config.get<string>("PASSWORD_BREACH_CHECK") ?? "").toLowerCase();
    if (mode !== "true" && mode !== "hibp" && mode !== "1") {
      return false;
    }

    try {
      const sha1 = createHash("sha1").update(password).digest("hex").toUpperCase();
      const prefix = sha1.slice(0, 5);
      const suffix = sha1.slice(5);
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const res = await fetch(`https://api.pwnedpasswords.com/range/${prefix}`, {
        signal: controller.signal,
        headers: { "Add-Padding": "true" },
      }).finally(() => clearTimeout(timeout));
      if (!res.ok) return false; // fail-open
      const body = await res.text();
      return body.split("\n").some((line) => line.split(":")[0]?.trim().toUpperCase() === suffix);
    } catch (error) {
      this.logger.warn("password_breach_check_unavailable");
      return false; // fail-open to avoid blocking auth on network issues
    }
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
  ): Promise<{ id: string }> {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    const valid =
      user.passwordHash !== null &&
      (await bcrypt.compare(dto.currentPassword, user.passwordHash));

    if (!valid) {
      throw new UnauthorizedException("Current password is incorrect");
    }

    if (
      dto.confirmPassword !== undefined &&
      dto.confirmPassword !== dto.newPassword
    ) {
      throw new BadRequestException("New password and confirmation do not match");
    }

    if (await bcrypt.compare(dto.newPassword, user.passwordHash ?? "")) {
      throw new BadRequestException(
        "New password must be different from the current password.",
      );
    }

    await this.assertPasswordStrength(dto.newPassword, user.email);
    await this.checkPasswordHistory(userId, dto.newPassword);

    const passwordHash = await bcrypt.hash(dto.newPassword, PASSWORD_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: userId },
        data: { passwordHash, mustChangePassword: false },
      }),
      this.prisma.passwordHistory.create({
        data: { userId, passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    // Clean up old password history entries (keep only last PASSWORD_HISTORY_LIMIT)
    await this.prunePasswordHistory(userId);

    logPasswordChanged(user.id, user.email, user.role, user.schoolId ?? undefined, undefined);

    if (user.role === "ADMIN") {
      await this.audit?.record({
        actorId: user.id,
        schoolId: user.schoolId ?? null,
        action: "UPDATE",
        entity: "user_password",
        entityId: user.id,
        metadata: { source: "auth.changePassword", actorName: user.name },
      });
    }

    return { id: userId };
  }

  private async checkPasswordHistory(userId: string, newPassword: string): Promise<void> {
    const history = await this.prisma.passwordHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: PASSWORD_HISTORY_LIMIT,
      select: { passwordHash: true },
    });

    for (const entry of history) {
      if (await bcrypt.compare(newPassword, entry.passwordHash)) {
        throw new BadRequestException(
          `Password cannot be reused. Please choose a password different from your last ${PASSWORD_HISTORY_LIMIT} passwords.`,
        );
      }
    }
  }

  private async prunePasswordHistory(userId: string): Promise<void> {
    const history = await this.prisma.passwordHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      skip: PASSWORD_HISTORY_LIMIT,
      select: { id: true },
    });

    if (history.length > 0) {
      await this.prisma.passwordHistory.deleteMany({
        where: { id: { in: history.map((h) => h.id) } },
      });
    }
  }

  private async issueSession(
    user: UserWithSchool,
    meta: SessionMeta,
  ): Promise<IssuedSession> {
    const payload: JwtPayload = {
      sub: user.id,
      role: user.role as JwtPayload["role"],
      schoolId: user.schoolId,
    };

    const accessToken = await this.jwt.signAsync(payload, {
      expiresIn: await this.accessTokenTtlSeconds(),
    });
    const { rawToken, maxAgeMs } = await this.createRefreshToken(
      user.id,
      meta,
    );

    return {
      accessToken,
      refreshToken: rawToken,
      refreshMaxAgeMs: maxAgeMs,
      user: toUserProfile(user),
    };
  }

  private async createRefreshToken(
    userId: string,
    meta: SessionMeta,
  ): Promise<{ rawToken: string; maxAgeMs: number }> {
    const rawToken = randomBytes(48).toString("base64url");
    const ttlDays =
      this.config.get<number>("REFRESH_TOKEN_TTL_DAYS") ?? 7;
    const maxAgeMs = ttlDays * DAY_MS;

    await this.prisma.refreshToken.create({
      data: {
        userId,
        tokenHash: this.hashToken(rawToken),
        expiresAt: new Date(Date.now() + maxAgeMs),
        userAgent: meta.userAgent?.slice(0, 255),
        ip: meta.ip,
      },
    });

    return { rawToken, maxAgeMs };
  }

  private hashToken(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }

  private async uniqueSchoolSlug(name: string): Promise<string> {
    const base = slugifySchoolName(name);

    // School names may repeat; subdomains may not. Prefer the exact
    // name-derived slug, then readable numeric suffixes, then random.
    for (const candidate of slugCandidates(base)) {
      if (RESERVED_SCHOOL_SLUGS.has(candidate)) {
        continue;
      }
      const existing = await this.prisma.school.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }

    return `${base}-${randomBytes(4).toString("hex")}`;
  }
}

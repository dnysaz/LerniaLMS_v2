import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import type { Paginated, UserProfile } from "@lernialms/shared";
import { Prisma, type User } from "@prisma/client";
import bcrypt from "bcryptjs";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { normalizeAvatarUrl } from "../../common/safe-url.js";
import {
  accountEmailLocalPart,
  defaultAccountPassword,
  generateInitialPassword,
} from "../../common/utils/password.js";
import { compareNaturally, sortNaturallyBy } from "../../common/utils/natural-sort.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { toUserProfile, type UserWithSchool } from "../auth/auth.mapper.js";
import { AuditService } from "../audit/audit.service.js";
import { IdCodeService } from "../id-codes/id-codes.service.js";
import { MailService, type EmailDeliveryStatus } from "../mail/mail.service.js";
import { NotificationsService } from "../notifications/notifications.service.js";
import type { BulkCreateStudentsDto } from "./dto/bulk-create-students.dto.js";
import type { CreateStudentDto } from "./dto/create-student.dto.js";
import type { CreateTeacherDto } from "./dto/create-teacher.dto.js";
import type { CreateUserDto } from "./dto/create-user.dto.js";
import type { QueryUsersDto } from "./dto/query-users.dto.js";
import type { UpdateUserDto } from "./dto/update-user.dto.js";

const PASSWORD_ROUNDS = 12;
const PASSWORD_HISTORY_LIMIT = 5;
const PENDING_CODE_PREFIX = "std-pending-";

function isPendingStudentCode(code: string | null | undefined): boolean {
  return Boolean(code?.startsWith(PENDING_CODE_PREFIX));
}

const USER_INCLUDE = {
  school: true,
  class: { select: { id: true, name: true } },
} satisfies Prisma.UserInclude;

export type CredentialsEmailStatus = EmailDeliveryStatus;

@Injectable()
export class UsersService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifications: NotificationsService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    private readonly idCodes: IdCodeService,
    private readonly config: ConfigService,
  ) {}

  async list(
    actor: AuthenticatedUser,
    query: QueryUsersDto,
  ): Promise<Paginated<UserProfile>> {
    const where = await this.buildScope(actor, query);

    const [users, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        include: USER_INCLUDE,
      }),
      this.prisma.user.count({ where }),
    ]);

    // Sort every matching account first, then take this page. A plain text
    // order puts "Demo 10" before "Demo 2".
    const sorted = [...users].sort(
      (a, b) =>
        a.role.localeCompare(b.role) || compareNaturally(a.name, b.name),
    );
    const page = sorted.slice(query.skip, query.skip + query.limit);

    return {
      items: page.map(toUserProfile),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  async findOne(actor: AuthenticatedUser, idOrCode: string): Promise<UserProfile> {
    // Build where clause with authorization scope from the start
    const where: Prisma.UserWhereInput = {
      OR: [
        { id: idOrCode },
        { studentCode: idOrCode },
        { teacherCode: idOrCode },
      ],
    };

    // Apply authorization scope upfront to prevent IDOR
    if (actor.role === "ADMIN" && actor.schoolId) {
      where.schoolId = actor.schoolId;
    } else if (actor.role === "TEACHER") {
      if (!actor.schoolId) {
        throw new ForbiddenException("Account not linked to a school");
      }
      where.schoolId = actor.schoolId;
      where.role = "STUDENT";
      // Graduated students are an admin-only archive.
      where.status = { not: "GRADUATED" };
      const classes = await this.prisma.class.findMany({
        where: {
          schoolId: actor.schoolId,
          OR: [
            { homeroomTeacherId: actor.id },
            { courses: { some: { teacherId: actor.id } } },
            { teachers: { some: { teacherId: actor.id } } },
          ],
        },
        select: { id: true },
      });
      where.classId = { in: classes.map((classroom) => classroom.id) };
    } else if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("You do not have access to this user");
    }

    const user = await this.prisma.user.findFirst({
      where,
      include: USER_INCLUDE,
    });

    if (!user) {
      throw new NotFoundException("User not found");
    }

    return toUserProfile(user);
  }

  async emailStatus(): Promise<CredentialsEmailStatus> {
    return this.mail.status();
  }

  async create(
    actor: AuthenticatedUser,
    dto: CreateUserDto,
  ): Promise<{
    user: UserProfile;
    credentialsEmailPending: boolean;
    emailError: string | null;
  }> {
    const role = dto.role;

    if (role === "SUPERADMIN") {
      throw new ForbiddenException("Superadmin accounts cannot be created here");
    }

    return this.createSchoolAccount(actor, {
      name: dto.name,
      email: dto.email,
      role,
    });
  }

  async createStudent(
    actor: AuthenticatedUser,
    dto: CreateStudentDto,
  ): Promise<{
    user: UserProfile;
    credentialsEmailPending: boolean;
    emailError: string | null;
  }> {
    return this.createSchoolAccount(actor, {
      name: dto.name,
      role: "STUDENT",
      classId: dto.classId,
    });
  }

  async createTeacher(
    actor: AuthenticatedUser,
    dto: CreateTeacherDto,
  ): Promise<{
    user: UserProfile;
    credentialsEmailPending: boolean;
    emailError: string | null;
  }> {
    if (actor.role !== "ADMIN" || !actor.schoolId) {
      throw new ForbiddenException(
        "Only school admins can create user accounts",
      );
    }

    const classIds = Array.from(new Set(dto.classIds ?? []));
    // Subject classes are separate from homeroom classes (classIds).
    const subjectClassIds = Array.from(new Set(dto.subjectClassIds ?? []));
    const allClassIds = Array.from(new Set([...classIds, ...subjectClassIds]));

    if (allClassIds.length > 0) {
      const classes = await this.prisma.class.findMany({
        where: { id: { in: allClassIds }, schoolId: actor.schoolId },
        select: { id: true },
      });

      if (classes.length !== allClassIds.length) {
        throw new BadRequestException(
          "Some of the selected classes were not found in your school",
        );
      }
    }

    const result = await this.createSchoolAccount(actor, {
      name: dto.name,
      role: "TEACHER",
    });

    if (classIds.length > 0) {
      await this.prisma.class.updateMany({
        where: { id: { in: classIds }, schoolId: actor.schoolId },
        data: { homeroomTeacherId: result.user.id },
      });
    }

    if (subjectClassIds.length > 0) {
      await this.prisma.classTeacher.createMany({
        data: subjectClassIds.map((classId) => ({
          classId,
          teacherId: result.user.id,
        })),
        skipDuplicates: true,
      });
    }

    return result;
  }

  async createStudentsBulk(
    actor: AuthenticatedUser,
    dto: BulkCreateStudentsDto,
  ): Promise<{
    created: UserProfile[];
    failed: Array<{ name: string; email: string; error: string }>;
    credentialsEmailPending: boolean;
    emailError: string | null;
  }> {
    const created: UserProfile[] = [];
    const failed: Array<{ name: string; email: string; error: string }> = [];

    let credentialsEmailPending = false;
    let emailError: string | null = null;

    for (const row of dto.students) {
      try {
        const result = await this.createSchoolAccount(actor, {
          name: row.name,
          role: "STUDENT",
        });
        created.push(result.user);
        if (result.credentialsEmailPending) credentialsEmailPending = true;
        if (!emailError && result.emailError) emailError = result.emailError;
      } catch (error) {
        failed.push({
          name: row.name,
          email: "",
          error:
            error instanceof Error ? error.message : "Failed to create student",
        });
      }
    }

    return {
      created,
      failed,
      credentialsEmailPending,
      emailError,
    };
  }

  async update(
    actor: AuthenticatedUser,
    userId: string,
    dto: UpdateUserDto,
  ): Promise<UserProfile> {
    // Build where clause with authorization scope from the start
    const where: Prisma.UserWhereInput = {
      OR: [
        { id: userId },
        { studentCode: userId },
      ],
    };

    // Apply authorization scope upfront to prevent IDOR
    if (actor.role === "ADMIN" && actor.schoolId) {
      where.schoolId = actor.schoolId;
    } else if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("You do not have access to this user");
    }

    const target = await this.prisma.user.findFirst({
      where,
      include: USER_INCLUDE,
    });

    if (!target) {
      throw new NotFoundException("User not found");
    }

    this.assertCanManage(actor, target);

    const data: Prisma.UserUpdateInput = {};

    if (dto.name !== undefined) {
      const name = dto.name.trim();
      if (name.length < 2) {
        throw new BadRequestException("Name must be at least 2 characters");
      }
      data.name = name;
    }

    if (dto.email !== undefined) {
      const email = dto.email.trim().toLowerCase();
      if (email !== target.email) {
        // Admins keep a globally unique address (main-site login); teacher and
        // student addresses only need to be unique within their school role.
        const existing = await this.prisma.user.findFirst({
          where:
            target.role === "ADMIN" || target.role === "SUPERADMIN"
              ? { email, role: { in: ["ADMIN", "SUPERADMIN"] }, id: { not: target.id } }
              : { email, schoolId: target.schoolId, role: target.role, id: { not: target.id } },
          select: { id: true },
        });
        if (existing) {
          throw new ConflictException("Email is already registered");
        }
        data.email = email;
      }
    }

    if (dto.status !== undefined) {
      if (dto.status === "GRADUATED" && target.role !== "STUDENT") {
        throw new BadRequestException(
          "Only student accounts can be marked as graduated",
        );
      }
      data.status = dto.status;
      if (dto.status === "GRADUATED") {
        // Keep the first graduation date when the admin saves the form again.
        data.graduatedAt = target.graduatedAt ?? new Date();
      } else if (target.status === "GRADUATED") {
        // Setting the account back to any other state reopens it.
        data.graduatedAt = null;
      }
    }

    if (dto.classId !== undefined) {
      if (target.role !== "STUDENT") {
        throw new BadRequestException(
          "Only student accounts can be assigned to a class",
        );
      }

      const nextClassId = dto.classId?.trim() || null;

      if (nextClassId !== target.classId) {
        if (!nextClassId) {
          data.class = { disconnect: true };
          if (!isPendingStudentCode(target.studentCode)) {
            data.studentCode = this.idCodes.pendingStudentCode();
          }
        } else {
          const classroom = await this.resolveStudentClass(
            actor,
            target,
            nextClassId,
          );
          data.class = { connect: { id: classroom.id } };
          data.studentCode = await this.idCodes.generateStudentCode({
            schoolId: classroom.schoolId,
            classroom: { id: classroom.id, code: classroom.code },
            entryYear: target.entryYear,
          });
        }
      }
    }

    const normalize = (v: string | null | undefined) => {
      if (v === undefined) return undefined;
      if (v === null) return null;
      const t = v.trim();
      return t.length ? t : null;
    };
    if (dto.avatarUrl !== undefined)
      data.avatarUrl = normalizeAvatarUrl(dto.avatarUrl);
    if (dto.phone !== undefined) data.phone = normalize(dto.phone);
    if (dto.bio !== undefined) data.bio = normalize(dto.bio);
    if (dto.address !== undefined) data.address = normalize(dto.address);
    if (dto.parentName !== undefined) data.parentName = normalize(dto.parentName);
    if (dto.previousSchool !== undefined) data.previousSchool = normalize(dto.previousSchool);
    if (dto.entryYear !== undefined) data.entryYear = dto.entryYear;
    if (dto.preferredLocale !== undefined) {
      data.preferredLocale = dto.preferredLocale;
    }

    const user = await this.prisma.user.update({
      where: { id: target.id },
      data,
      include: USER_INCLUDE,
    });

    if (dto.status === "SUSPENDED" || dto.status === "GRADUATED") {
      await this.prisma.refreshToken.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: target.schoolId,
        action: "UPDATE",
        entity: "user",
        entityId: user.id,
        before: { name: target.name, status: target.status, role: target.role, email: target.email },
        after: { name: user.name, status: user.status, role: user.role, email: user.email },
        metadata: { source: "users.update" },
      });
    }

    return toUserProfile(user);
  }

  async assignStudentClass(
    actor: AuthenticatedUser,
    userId: string,
    classId: string | null,
  ): Promise<UserProfile> {
    // Build where clause with authorization scope from the start
    const where: Prisma.UserWhereInput = { id: userId };

    // Apply authorization scope upfront to prevent IDOR
    if (actor.role === "ADMIN" && actor.schoolId) {
      where.schoolId = actor.schoolId;
    } else if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("You do not have access to this user");
    }

    const target = await this.prisma.user.findFirst({
      where,
      include: USER_INCLUDE,
    });

    if (!target) {
      throw new NotFoundException("Student not found");
    }

    this.assertCanManage(actor, target);

    if (target.role !== "STUDENT") {
      throw new BadRequestException("Only student accounts can be assigned to a class");
    }

    if (!classId) {
      if (!target.classId && isPendingStudentCode(target.studentCode)) {
        return toUserProfile(target);
      }

      const user = await this.prisma.user.update({
        where: { id: target.id },
        data: {
          class: { disconnect: true },
          studentCode: isPendingStudentCode(target.studentCode)
            ? target.studentCode
            : this.idCodes.pendingStudentCode(),
        },
        include: USER_INCLUDE,
      });
      if (actor.role === "ADMIN") {
        await this.audit.record({
          actorId: actor.id,
          schoolId: target.schoolId,
          action: "UPDATE",
          entity: "student_class",
          entityId: target.id,
          before: { classId: target.classId ?? null },
          after: { classId: null },
          metadata: { source: "users.assignStudentClass" },
        });
      }
      return toUserProfile(user);
    }

    if (target.classId === classId) {
      return toUserProfile(target);
    }

    const classroom = await this.resolveStudentClass(actor, target, classId);

    const user = await this.prisma.user.update({
      where: { id: target.id },
      data: {
        class: { connect: { id: classroom.id } },
        studentCode: await this.idCodes.generateStudentCode({
          schoolId: classroom.schoolId,
          classroom: { id: classroom.id, code: classroom.code },
          entryYear: target.entryYear,
        }),
      },
      include: USER_INCLUDE,
    });

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: target.schoolId,
        action: "UPDATE",
        entity: "student_class",
        entityId: target.id,
        before: { classId: target.classId ?? null },
        after: { classId: classroom.id },
        metadata: { source: "users.assignStudentClass" },
      });
    }

    return toUserProfile(user);
  }

  async resetPassword(
    actor: AuthenticatedUser,
    userId: string,
  ): Promise<{
    id: string;
    email: string;
    temporaryPassword: string;
    resetLinkEmailPending: boolean;
    emailError: string | null;
  }> {
    // Build where clause with authorization scope from the start
    const where: Prisma.UserWhereInput = { id: userId };

    // Apply authorization scope upfront to prevent IDOR
    if (actor.role === "ADMIN" && actor.schoolId) {
      where.schoolId = actor.schoolId;
    } else if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("You do not have access to this user");
    }

    const target = await this.prisma.user.findFirst({ where });

    if (!target) {
      throw new NotFoundException("User not found");
    }

    this.assertCanManage(actor, target);

    if (target.role !== "STUDENT" && target.role !== "TEACHER") {
      throw new BadRequestException(
        "Only student and teacher passwords can be reset from this page",
      );
    }

    // The account address is generated, so a reset link has no inbox to
    // reach. The admin resets the account back to the shared first password
    // and hands it to the teacher or student; they must change it again.
    const temporaryPassword = defaultAccountPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, PASSWORD_ROUNDS);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: target.id },
        data: {
          passwordHash,
          mustChangePassword: true,
          failedLoginAttempts: 0,
          lockedUntil: null,
          lastFailedLogin: null,
        },
      }),
      this.prisma.passwordHistory.create({
        data: { userId: target.id, passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: target.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    await this.prunePasswordHistory(target.id);

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: target.schoolId,
        action: "UPDATE",
        entity: "user_password",
        entityId: target.id,
        after: { targetEmail: target.email, targetRole: target.role },
        metadata: { source: "users.resetPassword" },
      });
    }

    return {
      id: target.id,
      email: target.email,
      temporaryPassword,
      resetLinkEmailPending: false,
      emailError: null,
    };
  }

  async remove(
    actor: AuthenticatedUser,
    userId: string,
  ): Promise<{ id: string }> {
    // Build where clause with authorization scope from the start
    const where: Prisma.UserWhereInput = { id: userId };

    // Apply authorization scope upfront to prevent IDOR
    if (actor.role === "ADMIN" && actor.schoolId) {
      where.schoolId = actor.schoolId;
    } else if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("You do not have access to this user");
    }

    const target = await this.prisma.user.findFirst({ where });

    if (!target) {
      throw new NotFoundException("User not found");
    }

    this.assertCanDelete(actor, target);
    await this.prisma.$transaction([
      this.prisma.refreshToken.deleteMany({ where: { userId: target.id } }),
      this.prisma.user.delete({ where: { id: target.id } }),
    ]);

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: target.schoolId,
        action: "DELETE",
        entity: "user",
        entityId: target.id,
        before: { role: target.role, email: target.email, name: target.name },
        metadata: { source: "users.remove" },
      });
    }

    return { id: target.id };
  }

  private async createSchoolAccount(
    actor: AuthenticatedUser,
    input: {
      name: string;
      email?: string;
      role: "ADMIN" | "TEACHER" | "STUDENT";
      classId?: string;
    },
  ): Promise<{
    user: UserProfile;
    credentialsEmailPending: boolean;
    emailError: string | null;
  }> {
    // Only the school admin can create school accounts. Superadmin may
    // only edit/delete existing accounts; school accounts must be
    // created by the school admin.
    if (actor.role !== "ADMIN") {
      throw new ForbiddenException(
        "Only school admins can create user accounts",
      );
    }

    const schoolId = actor.schoolId;

    if (!schoolId) {
      throw new BadRequestException("schoolId is required");
    }

    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
    });

    if (!school) {
      throw new NotFoundException("School not found");
    }

    await this.assertPlanCapacity(schoolId, input.role);

    const name = input.name.trim();
    if (name.length < 2) {
      throw new BadRequestException("Name must be at least 2 characters");
    }

    // Teachers and students sign in on the school portal, so they get a
    // Lernia address built from their name. The school never has to collect
    // their personal email. Admin accounts keep a real address for main-site
    // login and stay globally unique.
    const managedAccount =
      input.role === "TEACHER" || input.role === "STUDENT";
    let email = managedAccount
      ? await this.generateSchoolEmail(name, schoolId, input.role)
      : (input.email ?? "").trim().toLowerCase();

    if (!managedAccount) {
      const existing = await this.prisma.user.findFirst({
        where: { email, role: { in: ["ADMIN", "SUPERADMIN"] } },
        select: { id: true },
      });

      if (existing) {
        throw new ConflictException("Email is already registered as an admin");
      }
    }

    let classroom:
      | { id: string; code: string; name: string; maxStudents: number | null; schoolId: string; _count: { students: number } }
      | null = null;

    if (input.classId) {
      if (input.role !== "STUDENT") {
        throw new BadRequestException("Only students can be assigned to a class");
      }

      classroom = await this.prisma.class.findUnique({
        where: { id: input.classId },
        include: { _count: { select: { students: true } } },
      });

      if (!classroom) {
        throw new NotFoundException("Class not found");
      }

      if (classroom.schoolId !== schoolId) {
        throw new ForbiddenException("You do not have access to this class");
      }

      if (
        classroom.maxStudents !== null &&
        classroom._count.students >= classroom.maxStudents
      ) {
        throw new BadRequestException(
          `${classroom.name} is full. Increase the maximum students or choose another class.`,
        );
      }
    }

    const password = managedAccount
      ? defaultAccountPassword()
      : generateInitialPassword();
    const passwordHash = await bcrypt.hash(password, PASSWORD_ROUNDS);

    const nextStudentCode = async (): Promise<string | null> =>
      input.role === "STUDENT"
        ? await this.idCodes.generateStudentCode({
            schoolId,
            classroom: classroom
              ? { id: classroom.id, code: classroom.code }
              : null,
          })
        : null;

    const nextTeacherCode = async (): Promise<string | null> =>
      input.role === "TEACHER"
        ? await this.idCodes.generateTeacherCode({ schoolId })
        : null;

    const createUser = (
      email: string,
      studentCode: string | null,
      teacherCode: string | null,
    ) =>
      this.prisma.user.create({
        data: {
          email,
          name,
          role: input.role,
          status: "INVITED",
          passwordHash,
          schoolId,
          classId: classroom?.id ?? null,
          studentCode,
          teacherCode,
          // Generated addresses cannot receive a confirmation mail, and the
          // shared first password must be replaced after sign-in.
          emailVerifiedAt: managedAccount ? new Date() : undefined,
          mustChangePassword: managedAccount,
        },
        include: USER_INCLUDE,
      });

    let user: Prisma.UserGetPayload<{ include: typeof USER_INCLUDE }> | null =
      null;
    let studentCode = await nextStudentCode();
    let teacherCode = await nextTeacherCode();

    // Concurrent creates can compute the same ID. Retry with a freshly
    // generated code instead of surfacing a 500 to the admin.
    for (let attempt = 0; attempt < 5; attempt += 1) {
      try {
        user = await createUser(email, studentCode, teacherCode);
        break;
      } catch (error) {
        if (
          this.isUniqueViolation(error, "studentCode") ||
          this.isUniqueViolation(error, "teacherCode")
        ) {
          if (attempt >= 4) {
            throw new ConflictException(
              "Could not allocate a unique ID. Please try again.",
            );
          }
          studentCode = await nextStudentCode();
          teacherCode = await nextTeacherCode();
          continue;
        }

        // A concurrent create can take the generated address between the
        // availability check and the insert. Try the next number instead.
        if (this.isUniqueViolation(error, "email") && managedAccount && attempt < 4) {
          email = await this.generateSchoolEmail(name, schoolId, input.role);
          continue;
        }

        if (this.isUniqueViolation(error)) {
          throw new ConflictException("Email is already registered");
        }

        throw error;
      }
    }

    if (!user) {
      throw new ConflictException(
        "Could not allocate a unique ID. Please try again.",
      );
    }

    await this.notifications.notifySuperadmins({
      actorId: actor.id,
      type: "user_created",
      title: "New account created",
      body: `${actor.name} created a ${input.role} account: ${email} in ${school.name}.`,
      link: "/sys-admin/users",
    });

    // Teachers/students must sign in on their school portal subdomain, not
    // the main site. The email links to a stable /go redirect built from the
    // school id, which resolves to the school's current subdomain at click
    // time — so already-delivered emails keep working even if a superadmin
    // later changes the school slug. `portalUrl` is the readable current
    // address shown in the email body.
    const portalDomain =
      this.config.get<string>("SCHOOL_PORTAL_DOMAIN") ?? "lernialms.com";
    const webUrl = (
      this.config.get<string>("WEB_URL") ?? "https://lernialms.com"
    ).replace(/\/$/, "");
    const rolePath =
      input.role === "TEACHER"
        ? "teacher"
        : input.role === "STUDENT"
          ? "student"
          : null;
    const portalLoginUrl =
      rolePath && school.slug
        ? {
            loginUrl: `${webUrl}/go/${school.id}/${rolePath}`,
            portalUrl: `https://${school.slug}.${portalDomain}/${rolePath}/login`,
          }
        : {};

    // Generated addresses have no inbox. The school admin hands the shared
    // first password to the teacher or student directly.
    const delivery = managedAccount
      ? { sent: false, error: null }
      : await this.mail.sendAccountCredentials({
          to: email,
          name: user.name,
          role: input.role,
          password,
          ...portalLoginUrl,
        });

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId,
        action: "CREATE",
        entity: "user",
        entityId: user.id,
        after: { role: user.role, email: user.email, name: user.name },
        metadata: { source: "users.create" },
      });
    }

    return {
      user: toUserProfile(user),
      credentialsEmailPending: !delivery.sent,
      emailError: delivery.error ?? null,
    };
  }

  /**
   * `johndoe@lernialms.com` from the name, then `johndoe2@...`, `johndoe3@...`
   * until the address is free within this school and role.
   */
  private async generateSchoolEmail(
    name: string,
    schoolId: string,
    role: "ADMIN" | "TEACHER" | "STUDENT",
  ): Promise<string> {
    const domain =
      this.config.get<string>("SCHOOL_ACCOUNT_EMAIL_DOMAIN") ?? "lernialms.com";
    const base = accountEmailLocalPart(name);
    const candidates = [base];
    for (let suffix = 2; suffix <= 99; suffix += 1) {
      candidates.push(`${base}${suffix}`);
    }

    const taken = await this.prisma.user.findMany({
      where: {
        schoolId,
        role,
        email: { in: candidates.map((local) => `${local}@${domain}`) },
      },
      select: { email: true },
    });
    const takenEmails = new Set(taken.map((user) => user.email));

    const free = candidates.find(
      (local) => !takenEmails.has(`${local}@${domain}`),
    );

    return `${free ?? `${base}${Date.now()}`}@${domain}`;
  }

  private async assertPlanCapacity(
    schoolId: string,
    role: "ADMIN" | "TEACHER" | "STUDENT",
  ): Promise<void> {
    const subscription = await this.prisma.subscription.findUnique({
      where: { schoolId },
      include: { plan: true },
    });
    if (!subscription) return;

    const limit =
      role === "STUDENT"
        ? subscription.plan.maxStudents
        : role === "TEACHER"
          ? subscription.plan.maxTeachers
          : subscription.plan.maxAdmins;
    const used = await this.prisma.user.count({
      where: { schoolId, role },
    });
    if (used >= limit) {
      const label =
        role === "STUDENT"
          ? "students"
          : role === "TEACHER"
            ? "teachers"
            : "administrators";
      throw new BadRequestException(
        `Your ${subscription.plan.name} plan allows up to ${limit} ${label}. Upgrade the plan to add more.`,
      );
    }
  }

  private async resolveStudentClass(
    actor: AuthenticatedUser,
    target: User,
    classId: string,
  ) {
    const classroom = await this.prisma.class.findUnique({
      where: { id: classId },
      include: { _count: { select: { students: true } } },
    });

    if (!classroom) {
      throw new NotFoundException("Class not found");
    }

    if (actor.role !== "SUPERADMIN" && classroom.schoolId !== actor.schoolId) {
      throw new ForbiddenException("You do not have access to this class");
    }

    if (target.schoolId !== classroom.schoolId) {
      throw new ForbiddenException(
        "Student and class belong to different schools",
      );
    }

    if (
      classroom.maxStudents !== null &&
      classroom._count.students >= classroom.maxStudents
    ) {
      throw new BadRequestException(
        `${classroom.name} is full. Increase the maximum students or choose another class.`,
      );
    }

    return classroom;
  }

  private isUniqueViolation(error: unknown, field?: string): boolean {
    if (
      !(error instanceof Prisma.PrismaClientKnownRequestError) ||
      error.code !== "P2002"
    ) {
      return false;
    }

    if (!field) return true;

    const target = error.meta?.target;
    return Array.isArray(target)
      ? target.includes(field)
      : target === field;
  }

  private assertCanDelete(actor: AuthenticatedUser, target: User): void {
    if (target.role === "SUPERADMIN") {
      throw new ForbiddenException("Superadmin accounts cannot be deleted");
    }
    if (target.status === "GRADUATED") {
      throw new ForbiddenException(
        "Graduated students are kept as an archive. Set the account back to active before deleting it.",
      );
    }
    if (target.id === actor.id) {
      throw new ForbiddenException("You cannot delete your own account");
    }

    if (actor.role === "SUPERADMIN") {
      return;
    }

    if (actor.role !== "ADMIN" || actor.schoolId !== target.schoolId) {
      throw new ForbiddenException("You do not have access to this user");
    }

    if (target.role === "ADMIN") {
      throw new ForbiddenException(
        "Admin accounts cannot be deleted from the user list",
      );
    }
  }

  private async buildScope(
    actor: AuthenticatedUser,
    query: QueryUsersDto,
  ): Promise<Prisma.UserWhereInput> {
    const where: Prisma.UserWhereInput = {};

    if (actor.role === "SUPERADMIN") {
      if (query.schoolId) {
        where.schoolId = query.schoolId;
      }

      if (query.role) {
        where.role = query.role;
      }
    } else {
      if (!actor.schoolId) {
        throw new ForbiddenException("Account not linked to a school");
      }

      if (query.role === "SUPERADMIN") {
        throw new ForbiddenException(
          "You do not have access to superadmin accounts",
        );
      }

      where.schoolId = actor.schoolId;
      where.role = query.role ?? { not: "SUPERADMIN" };

      if (actor.role === "TEACHER") {
        if (query.role && query.role !== "STUDENT") {
          throw new ForbiddenException(
            "Teachers can only view student accounts",
          );
        }

        const classes = await this.prisma.class.findMany({
          where: {
            schoolId: actor.schoolId,
            OR: [
              { homeroomTeacherId: actor.id },
              { courses: { some: { teacherId: actor.id } } },
              { teachers: { some: { teacherId: actor.id } } },
            ],
          },
          select: { id: true },
        });
        const classIds = classes.map((classroom) => classroom.id);

        where.role = "STUDENT";
        if (query.classId) {
          where.classId = classIds.includes(query.classId)
            ? query.classId
            : { in: [] };
        } else {
          where.classId = { in: classIds };
        }
      }
    }

    if (query.status) {
      where.status = query.status;
    }

    // Graduated students are an archive for school admins only.
    if (actor.role === "TEACHER" || actor.role === "STUDENT") {
      where.status =
        query.status === "GRADUATED" ? { in: [] } : { not: "GRADUATED" };
    }

    if (query.classId && actor.role !== "TEACHER") {
      where.classId = query.classId;
    }

    if (query.search) {
      const search = query.search.trim();

      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { studentCode: { contains: search, mode: "insensitive" } },
      ];
    }

    return where;
  }

  private assertCanManage(actor: AuthenticatedUser, target: User): void {
    if (target.role === "SUPERADMIN") {
      throw new ForbiddenException("Superadmin accounts cannot be modified");
    }

    if (actor.role === "SUPERADMIN") {
      return;
    }

    if (actor.role !== "ADMIN" || actor.schoolId !== target.schoolId) {
      throw new ForbiddenException(
        "You do not have access to this user",
      );
    }

    if (target.role === "ADMIN") {
      throw new ForbiddenException(
        "Admin accounts cannot be modified from the user list",
      );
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
}

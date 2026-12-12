import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";
import { randomBytes } from "node:crypto";

import {
  formatIdPattern,
  nextIdSequence,
  validateIdPattern,
} from "../../common/utils/id-pattern.js";
import { PrismaService } from "../../prisma/prisma.service.js";

export type IdCodeRole = "student" | "teacher";

export type IdCodePatterns = {
  student: string | null;
  teacher: string | null;
};

export type StudentCodeInput = {
  schoolId: string;
  classroom: { id: string; code: string } | null;
  entryYear?: number | null;
};

export type TeacherCodeInput = {
  schoolId: string;
  joinedYear?: number;
};

const SETTING_KEYS: Record<IdCodeRole, string> = {
  student: "studentIdPattern",
  teacher: "teacherIdPattern",
};
const PENDING_CODE_PREFIX = "std-pending-";

@Injectable()
export class IdCodeService {
  constructor(private readonly prisma: PrismaService) {}

  async getPatterns(schoolId: string): Promise<IdCodePatterns> {
    const rows = await this.prisma.schoolSetting.findMany({
      where: { schoolId, key: { in: Object.values(SETTING_KEYS) } },
      select: { key: true, value: true },
    });
    const byKey = new Map(rows.map((row) => [row.key, row.value ?? ""]));
    const read = (role: IdCodeRole) => byKey.get(SETTING_KEYS[role])?.trim() || null;

    return { student: read("student"), teacher: read("teacher") };
  }

  async setPattern(
    schoolId: string,
    role: IdCodeRole,
    pattern: string | null,
  ): Promise<IdCodePatterns> {
    const value = (pattern ?? "").trim();
    if (value) {
      const error = validateIdPattern(value);
      if (error) throw new BadRequestException(error);
    }

    const key = SETTING_KEYS[role];
    await this.prisma.schoolSetting.upsert({
      where: { schoolId_key: { schoolId, key } },
      update: { value },
      create: { schoolId, key, value },
      select: { id: true },
    });

    return this.getPatterns(schoolId);
  }

  /**
   * Builds the next student ID. Without a pattern the old class based code is
   * used, so a school that never opens the ID page keeps working.
   */
  async generateStudentCode(input: StudentCodeInput): Promise<string> {
    const { classroom } = input;
    if (!classroom) return this.pendingStudentCode();

    const pattern = (await this.getPatterns(input.schoolId)).student;
    if (!pattern) {
      const codes = await this.studentCodes(input.schoolId);
      return this.legacyClassCode(classroom.code, codes);
    }

    const year = input.entryYear ?? new Date().getFullYear();
    const values = { classCode: classroom.code, year };
    const codes = await this.studentCodes(input.schoolId);
    const code = formatIdPattern(pattern, {
      ...values,
      seq: nextIdSequence(pattern, codes, values),
    });

    return code ?? this.pendingStudentCode();
  }

  /** Builds the next teacher ID. Without a pattern the account has no ID. */
  async generateTeacherCode(input: TeacherCodeInput): Promise<string | null> {
    const pattern = (await this.getPatterns(input.schoolId)).teacher;
    if (!pattern) return null;

    const values = { year: input.joinedYear ?? new Date().getFullYear() };
    const codes = await this.teacherCodes(input.schoolId);
    return formatIdPattern(pattern, {
      ...values,
      seq: nextIdSequence(pattern, codes, values),
    });
  }

  /**
   * Rewrites every student ID in the school with the current pattern. Codes
   * are written in one transaction, so a failure leaves the old IDs in place.
   */
  async applyStudentPattern(schoolId: string): Promise<number> {
    const pattern = (await this.getPatterns(schoolId)).student;
    if (!pattern) {
      throw new BadRequestException("Set a student ID pattern first");
    }

    const students = await this.prisma.user.findMany({
      where: { schoolId, role: "STUDENT", classId: { not: null } },
      select: {
        id: true,
        entryYear: true,
        createdAt: true,
        class: { select: { code: true } },
      },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    if (students.length === 0) return 0;

    return this.prisma.$transaction(async (tx) => {
      const used: string[] = [];
      let updated = 0;

      for (const student of students) {
        const classCode = student.class?.code;
        if (!classCode) continue;
        const year = student.entryYear ?? student.createdAt.getFullYear();
        const values = { classCode, year };
        const code = formatIdPattern(pattern, {
          ...values,
          seq: nextIdSequence(pattern, used, values),
        });
        if (!code) continue;

        // Clear the old code first so a new code may reuse it.
        await tx.user.update({
          where: { id: student.id },
          data: { studentCode: null },
        });
        await tx.user.update({
          where: { id: student.id },
          data: { studentCode: code },
        });
        used.push(code);
        updated += 1;
      }

      return updated;
    });
  }

  /** Rewrites every teacher ID in the school with the current pattern. */
  async applyTeacherPattern(schoolId: string): Promise<number> {
    const pattern = (await this.getPatterns(schoolId)).teacher;
    if (!pattern) {
      throw new BadRequestException("Set a teacher ID pattern first");
    }

    const teachers = await this.prisma.user.findMany({
      where: { schoolId, role: "TEACHER" },
      select: { id: true, createdAt: true },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    });
    if (teachers.length === 0) return 0;

    return this.prisma.$transaction(async (tx) => {
      const used: string[] = [];
      let updated = 0;

      for (const teacher of teachers) {
        const values = { year: teacher.createdAt.getFullYear() };
        const code = formatIdPattern(pattern, {
          ...values,
          seq: nextIdSequence(pattern, used, values),
        });
        if (!code) continue;

        await tx.user.update({
          where: { id: teacher.id },
          data: { teacherCode: null },
        });
        await tx.user.update({
          where: { id: teacher.id },
          data: { teacherCode: code },
        });
        used.push(code);
        updated += 1;
      }

      return updated;
    });
  }

  pendingStudentCode(): string {
    return `${PENDING_CODE_PREFIX}${randomBytes(4).toString("hex")}`;
  }

  private async studentCodes(
    schoolId: string,
    excludeUserId?: string,
  ): Promise<Array<string | null>> {
    const rows = await this.prisma.user.findMany({
      where: {
        schoolId,
        role: "STUDENT",
        studentCode: { not: null },
        ...(excludeUserId ? { id: { not: excludeUserId } } : {}),
      },
      select: { studentCode: true },
    });
    return rows.map((row) => row.studentCode);
  }

  private async teacherCodes(schoolId: string): Promise<Array<string | null>> {
    const rows = await this.prisma.user.findMany({
      where: { schoolId, role: "TEACHER", teacherCode: { not: null } },
      select: { teacherCode: true },
    });
    return rows.map((row) => row.teacherCode);
  }

  private legacyClassCode(classCode: string, codes: Array<string | null>): string {
    const prefix = `std-${classCode}-`;
    let highest = 0;
    for (const code of codes) {
      if (!code?.startsWith(prefix)) continue;
      const value = Number.parseInt(code.slice(prefix.length), 10);
      if (Number.isFinite(value) && value > highest) highest = value;
    }
    return `${prefix}${String(highest + 1).padStart(3, "0")}`;
  }
}

export function assertSchool(actor: {
  schoolId: string | null;
  role: string;
}): string {
  if (!actor.schoolId) {
    if (actor.role === "SUPERADMIN") {
      throw new BadRequestException("Pick a school first");
    }
    throw new ForbiddenException("Account not linked to a school");
  }
  return actor.schoolId;
}

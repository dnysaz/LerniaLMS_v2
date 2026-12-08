import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { Prisma } from "@prisma/client";
import { randomBytes } from "node:crypto";
import type { Response } from "express";
import PDFDocument from "pdfkit";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";

const CERTIFICATE_INCLUDE = {
  student: { select: { id: true, name: true, email: true } },
  course: {
    select: { id: true, title: true, teacherId: true, schoolId: true },
  },
  school: { select: { id: true, name: true } },
  enrollment: { select: { id: true, status: true, completedAt: true } },
} satisfies Prisma.CertificateInclude;

type CertificateWithRelations = Prisma.CertificateGetPayload<{
  include: typeof CERTIFICATE_INCLUDE;
}>;

@Injectable()
export class CertificatesService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Issues a certificate for a completed enrollment. Idempotent: the unique
   * `enrollmentId` makes concurrent calls safe.
   */
  async issueForEnrollment(enrollmentId: string) {
    const existing = await this.prisma.certificate.findUnique({
      where: { enrollmentId },
      include: CERTIFICATE_INCLUDE,
    });
    if (existing) return existing;

    const enrollment = await this.prisma.enrollment.findUnique({
      where: { id: enrollmentId },
      select: {
        id: true,
        status: true,
        schoolId: true,
        studentId: true,
        courseId: true,
      },
    });
    if (!enrollment) throw new NotFoundException("Enrollment not found");
    if (enrollment.status !== "COMPLETED") {
      throw new BadRequestException("The enrollment is not completed yet");
    }

    // 128 bits of randomness (32 hex chars) makes the public verification URL
    // unguessable; the previous 32-bit value could be enumerated.
    const serial = `LRN-${new Date().getFullYear()}-${randomBytes(16)
      .toString("hex")
      .toUpperCase()}`;

    try {
      return await this.prisma.certificate.create({
        data: {
          schoolId: enrollment.schoolId,
          studentId: enrollment.studentId,
          courseId: enrollment.courseId,
          enrollmentId: enrollment.id,
          serial,
        },
        include: CERTIFICATE_INCLUDE,
      });
    } catch (error) {
      // A concurrent request may have created it first.
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2002"
      ) {
        const created = await this.prisma.certificate.findUnique({
          where: { enrollmentId },
          include: CERTIFICATE_INCLUDE,
        });
        if (created) return created;
      }
      throw error;
    }
  }

  async list(actor: AuthenticatedUser) {
    const where = this.scope(actor);
    const rows = await this.prisma.certificate.findMany({
      where,
      include: CERTIFICATE_INCLUDE,
      orderBy: { issuedAt: "desc" },
    });
    return rows.map((row) => this.toSummary(row));
  }

  async findOne(actor: AuthenticatedUser, id: string) {
    const certificate = await this.load(id);
    this.assertAccess(actor, certificate);
    return this.toSummary(certificate);
  }

  /** Public verification endpoint. Never exposes email or internal ids. */
  async verify(serial: string) {
    const certificate = await this.prisma.certificate.findUnique({
      where: { serial },
      include: CERTIFICATE_INCLUDE,
    });
    if (!certificate) {
      return { valid: false };
    }
    return {
      valid: certificate.revokedAt === null,
      revokedAt: certificate.revokedAt,
      serial: certificate.serial,
      studentName: certificate.student.name,
      courseTitle: certificate.course.title,
      schoolName: certificate.school.name,
      issuedAt: certificate.issuedAt,
    };
  }

  async download(actor: AuthenticatedUser, id: string, response: Response) {
    const certificate = await this.load(id);
    this.assertAccess(actor, certificate);
    if (certificate.revokedAt) {
      throw new BadRequestException("This certificate has been revoked");
    }

    const filename = `certificate-${certificate.serial}.pdf`;
    response.setHeader("Content-Type", "application/pdf");
    response.setHeader(
      "Content-Disposition",
      `attachment; filename="${filename}"`,
    );

    const doc = new PDFDocument({ size: "A4", layout: "landscape", margin: 50 });
    doc.pipe(response);

    doc.fontSize(14).text("CERTIFICATE OF COMPLETION", { align: "center" });
    doc.moveDown(1.5);
    doc.fontSize(11).text("This certifies that", { align: "center" });
    doc.moveDown(0.5);
    doc.fontSize(28).text(certificate.student.name, { align: "center" });
    doc.moveDown(0.8);
    doc.fontSize(11).text("has successfully completed", { align: "center" });
    doc.moveDown(0.5);
    doc.fontSize(20).text(certificate.course.title, { align: "center" });
    doc.moveDown(2);
    doc.fontSize(10).text(certificate.school.name, { align: "center" });
    doc.moveDown(0.3);
    doc.text(
      `Issued ${certificate.issuedAt.toISOString().slice(0, 10)} · ${certificate.serial}`,
      { align: "center" },
    );
    doc.end();
  }

  private async load(id: string): Promise<CertificateWithRelations> {
    const certificate = await this.prisma.certificate.findUnique({
      where: { id },
      include: CERTIFICATE_INCLUDE,
    });
    if (!certificate) throw new NotFoundException("Certificate not found");
    return certificate;
  }

  private scope(actor: AuthenticatedUser): Prisma.CertificateWhereInput {
    if (actor.role === "SUPERADMIN") return {};
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }
    if (actor.role === "STUDENT") {
      return { schoolId: actor.schoolId, studentId: actor.id };
    }
    if (actor.role === "TEACHER") {
      return { schoolId: actor.schoolId, course: { teacherId: actor.id } };
    }
    return { schoolId: actor.schoolId };
  }

  private assertAccess(
    actor: AuthenticatedUser,
    certificate: CertificateWithRelations,
  ): void {
    if (actor.role === "SUPERADMIN") return;
    if (certificate.schoolId !== actor.schoolId) {
      throw new ForbiddenException("Access denied");
    }
    if (actor.role === "STUDENT" && certificate.studentId !== actor.id) {
      throw new ForbiddenException("Access denied");
    }
    if (
      actor.role === "TEACHER" &&
      certificate.course.teacherId !== actor.id
    ) {
      throw new ForbiddenException("Access denied");
    }
  }

  private toSummary(certificate: CertificateWithRelations) {
    return {
      id: certificate.id,
      serial: certificate.serial,
      issuedAt: certificate.issuedAt,
      revokedAt: certificate.revokedAt,
      student: certificate.student,
      course: { id: certificate.course.id, title: certificate.course.title },
      school: certificate.school,
    };
  }
}

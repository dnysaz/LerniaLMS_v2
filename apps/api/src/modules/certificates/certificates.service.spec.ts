import { describe, expect, it } from "vitest";

import { CertificatesService } from "./certificates.service.js";

function serviceWithCertificate(certificate: Record<string, unknown> | null) {
  const prisma = {
    certificate: { findUnique: async () => certificate },
  };

  return new CertificatesService(prisma as never);
}

describe("CertificatesService public verification", () => {
  it("returns a valid verification without exposing email", async () => {
    const service = serviceWithCertificate({
      serial: "LRN-2026-ABCD1234",
      revokedAt: null,
      issuedAt: new Date("2026-01-01"),
      student: { id: "student-1", name: "Student", email: "secret@example.com" },
      course: { id: "course-1", title: "Math", teacherId: null, schoolId: "school-a" },
      school: { id: "school-a", name: "School A" },
      enrollment: { id: "enrollment-1", status: "COMPLETED", completedAt: null },
    });

    const result = await service.verify("LRN-2026-ABCD1234");

    expect(result).toMatchObject({
      valid: true,
      studentName: "Student",
      courseTitle: "Math",
    });
    expect(result).not.toHaveProperty("student");
    expect(JSON.stringify(result)).not.toContain("secret@example.com");
  });

  it("returns valid: false for an unknown serial", async () => {
    const service = serviceWithCertificate(null);

    await expect(service.verify("UNKNOWN")).resolves.toEqual({ valid: false });
  });

  it("issues a certificate with a 128-bit, unguessable serial", async () => {
    let createdSerial = "";
    const prisma = {
      certificate: {
        findUnique: async () => null,
        create: async ({ data }: { data: { serial: string } }) => {
          createdSerial = data.serial;
          return { serial: data.serial };
        },
      },
      enrollment: {
        findUnique: async () => ({
          id: "enrollment-1",
          status: "COMPLETED",
          schoolId: "school-a",
          studentId: "student-1",
          courseId: "course-1",
        }),
      },
    };
    const service = new CertificatesService(prisma as never);

    await service.issueForEnrollment("enrollment-1");

    // Prefix + year + 32 uppercase hex chars (128 bits).
    expect(createdSerial).toMatch(/^LRN-\d{4}-[A-F0-9]{32}$/);
  });
});

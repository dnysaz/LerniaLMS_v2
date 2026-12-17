import { ForbiddenException } from "@nestjs/common";
import bcrypt from "bcryptjs";
import { describe, expect, it, vi } from "vitest";

import { AuthService } from "./auth.service.js";

const PASSWORD = "CorrectHorse1";
const passwordHash = bcrypt.hashSync(PASSWORD, 4);

function teacherUser() {
  return {
    id: "user-1",
    name: "Tara Teacher",
    email: "teacher@example.com",
    passwordHash,
    role: "TEACHER",
    status: "ACTIVE",
    schoolId: "school-1",
    emailVerifiedAt: new Date(),
    failedLoginAttempts: 0,
    lockedUntil: null,
    school: { id: "school-1", slug: "smp-1" },
    class: null,
  };
}

function serviceForMainSiteLogin() {
  const findFirst = vi.fn(async () => teacherUser());
  const update = vi.fn();
  const create = vi.fn();
  const signAsync = vi.fn(async () => "access-token");
  const prisma = {
    user: { findFirst, update },
    refreshToken: { create },
  };
  const config = {
    get: vi.fn((key: string) =>
      key === "SCHOOL_PORTAL_DOMAIN" ? "lernialms.com" : undefined,
    ),
  };
  const service = new AuthService(
    prisma as never,
    { signAsync } as never,
    config as never,
    {} as never,
  );

  return { service, signAsync, create };
}

describe("AuthService login surface", () => {
  it("rejects a teacher signing in on the main site without issuing a session", async () => {
    const { service, signAsync, create } = serviceForMainSiteLogin();

    const attempt = service.login(
      { email: "teacher@example.com", password: PASSWORD },
      {},
    );

    await expect(attempt).rejects.toBeInstanceOf(ForbiddenException);
    await expect(attempt).rejects.toThrow(
      "https://smp-1.lernialms.com",
    );
    expect(signAsync).not.toHaveBeenCalled();
    expect(create).not.toHaveBeenCalled();
  });
});

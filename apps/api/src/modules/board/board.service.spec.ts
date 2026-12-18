import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { BoardService } from "./board.service.js";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "teacher-1",
    email: "t@example.com",
    name: "Teacher",
    role: "TEACHER",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
    ...overrides,
  };
}

describe("BoardService tenant/role scoping", () => {
  it("denies listing notes for a class in another school", async () => {
    const prisma = {
      class: {
        findUnique: vi.fn().mockResolvedValue({
          id: "class-1",
          name: "A",
          schoolId: "school-b",
          homeroomTeacherId: "teacher-1",
        }),
      },
      boardNote: { findMany: vi.fn() },
    };
    const service = new BoardService(prisma as never, { record: vi.fn() } as never);

    await expect(service.list(actor(), "class-1")).rejects.toThrow("Access denied");
    expect(prisma.boardNote.findMany).not.toHaveBeenCalled();
  });

  it("denies teacher who is not homeroom/assigned from viewing class board", async () => {
    const prisma = {
      class: {
        findUnique: vi.fn().mockResolvedValue({
          id: "class-1",
          name: "A",
          schoolId: "school-a",
          homeroomTeacherId: "teacher-other",
        }),
      },
      course: { count: vi.fn().mockResolvedValue(0) },
      classTeacher: { count: vi.fn().mockResolvedValue(0) },
      boardNote: { findMany: vi.fn() },
    };
    const service = new BoardService(prisma as never, { record: vi.fn() } as never);

    await expect(service.list(actor(), "class-1")).rejects.toThrow(
      "You can only open your own classes",
    );
  });

  it("denies student viewing another class board", async () => {
    const prisma = {
      class: {
        findUnique: vi.fn().mockResolvedValue({
          id: "class-1",
          name: "A",
          schoolId: "school-a",
          homeroomTeacherId: "teacher-1",
        }),
      },
      boardNote: { findMany: vi.fn() },
    };
    const service = new BoardService(prisma as never, { record: vi.fn() } as never);

    await expect(
      service.list(actor({ role: "STUDENT", classId: "class-other" }), "class-1"),
    ).rejects.toThrow("You can only view your own class board");
  });
});

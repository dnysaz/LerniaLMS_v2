import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { TodosService } from "./todos.service.js";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "user-1",
    email: "u@example.com",
    name: "User",
    role: "STUDENT",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
    ...overrides,
  };
}

describe("TodosService ownership scoping", () => {
  it("toggles only the owner's todo within the same school", async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: "t1",
      userId: "user-1",
      schoolId: "school-a",
      completed: false,
    });
    const update = vi.fn().mockResolvedValue({ id: "t1", completed: true });
    const service = new TodosService(
      { todo: { findFirst, update } } as never,
      { notifyTeachers: vi.fn() } as never,
    );

    await service.toggle("t1", actor());

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: "t1", userId: "user-1", schoolId: "school-a" },
    });
    expect(update).toHaveBeenCalledWith({
      where: { id: "t1" },
      data: { completed: true },
    });
  });

  it("rejects toggling another user's todo", async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const update = vi.fn();
    const service = new TodosService(
      { todo: { findFirst, update } } as never,
      { notifyTeachers: vi.fn() } as never,
    );

    await expect(service.toggle("t-other", actor())).rejects.toThrow(
      "Todo not found",
    );
    expect(update).not.toHaveBeenCalled();
  });

  it("scopes delete to owner and school", async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: "t1",
      userId: "user-1",
      schoolId: "school-a",
      completed: false,
    });
    const del = vi.fn().mockResolvedValue({ id: "t1" });
    const service = new TodosService(
      { todo: { findFirst, delete: del } } as never,
      { notifyTeachers: vi.fn() } as never,
    );

    await service.remove("t1", actor());

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: "t1", userId: "user-1", schoolId: "school-a" },
    });
    expect(del).toHaveBeenCalledWith({ where: { id: "t1" } });
  });

  it("allows superadmin to access by id without owner constraint", async () => {
    const findFirst = vi.fn().mockResolvedValue({
      id: "t1",
      userId: "user-2",
      schoolId: "school-b",
      completed: true,
    });
    const update = vi.fn().mockResolvedValue({ id: "t1", completed: false });
    const service = new TodosService(
      { todo: { findFirst, update } } as never,
      { notifyTeachers: vi.fn() } as never,
    );

    await service.toggle("t1", actor({ role: "SUPERADMIN", schoolId: null }));

    expect(findFirst).toHaveBeenCalledWith({ where: { id: "t1" } });
  });
});

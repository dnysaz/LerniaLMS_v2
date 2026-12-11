import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { NotificationsService } from "./notifications.service.js";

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

describe("NotificationsService ownership scoping", () => {
  it("marks read only for the recipient owner", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 1 });
    const findFirst = vi.fn().mockResolvedValue({
      id: "n1",
      recipientId: "user-1",
      actorId: null,
      schoolId: "school-a",
      type: "x",
      title: "t",
      body: null,
      link: null,
      readAt: new Date("2026-01-01T00:00:00Z"),
      createdAt: new Date("2026-01-01T00:00:00Z"),
      actor: null,
    });
    const service = new NotificationsService({
      notification: { updateMany, findFirst },
    } as never);

    await service.markRead(actor(), "n1");

    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "n1", recipientId: "user-1" },
      data: { readAt: expect.any(Date) },
    });
    expect(findFirst).toHaveBeenCalledWith({
      where: { id: "n1", recipientId: "user-1" },
      include: { actor: { select: { name: true } } },
    });
  });

  it("does not mark another user's notification as read", async () => {
    const updateMany = vi.fn().mockResolvedValue({ count: 0 });
    const findFirst = vi.fn();
    const service = new NotificationsService({
      notification: { updateMany, findFirst },
    } as never);

    await expect(service.markRead(actor(), "n-other")).rejects.toThrow(
      "Notification not found",
    );
    expect(findFirst).not.toHaveBeenCalled();
  });

  it("deletes only the recipient owner's notification", async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 1 });
    const service = new NotificationsService({
      notification: { deleteMany },
    } as never);

    await expect(service.remove(actor(), "n1")).resolves.toEqual({ id: "n1" });
    expect(deleteMany).toHaveBeenCalledWith({
      where: { id: "n1", recipientId: "user-1" },
    });
  });

  it("does not delete another user's notification", async () => {
    const deleteMany = vi.fn().mockResolvedValue({ count: 0 });
    const service = new NotificationsService({
      notification: { deleteMany },
    } as never);

    await expect(service.remove(actor(), "n-other")).rejects.toThrow(
      "Notification not found",
    );
  });
});

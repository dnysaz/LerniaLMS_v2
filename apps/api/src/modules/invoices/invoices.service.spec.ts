import { describe, expect, it, vi } from "vitest";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { InvoicesService } from "./invoices.service.js";

function actor(overrides: Partial<AuthenticatedUser> = {}): AuthenticatedUser {
  return {
    id: "admin-1",
    email: "admin@example.com",
    name: "Admin",
    role: "ADMIN",
    schoolId: "school-a",
    schoolName: "School A",
    avatarUrl: null,
    classId: null,
    ...overrides,
  };
}

describe("InvoicesService tenant scoping", () => {
  it("denies reading an invoice from another school", async () => {
    const service = new InvoicesService({
      invoice: {
        findUnique: vi.fn().mockResolvedValue({
          id: "inv-1",
          schoolId: "school-b",
          orderId: null,
          amount: 100,
          status: "PENDING",
          issuedAt: new Date(),
          paidAt: null,
          school: { id: "school-b", name: "B", slug: "b" },
        }),
      },
      paymentOrder: { findUnique: vi.fn() },
      subscription: { findUnique: vi.fn() },
    } as never, { record: vi.fn() } as never);

    await expect(service.findOne(actor(), "inv-1")).rejects.toThrow("Access denied");
  });

  it("allows superadmin to read any invoice", async () => {
    const service = new InvoicesService({
      invoice: {
        findUnique: vi.fn().mockResolvedValue({
          id: "inv-1",
          schoolId: "school-b",
          orderId: null,
          amount: 100,
          status: "PENDING",
          issuedAt: new Date(),
          paidAt: null,
          school: { id: "school-b", name: "B", slug: "b" },
        }),
      },
      paymentOrder: { findUnique: vi.fn().mockResolvedValue(null) },
      subscription: { findUnique: vi.fn().mockResolvedValue(null) },
    } as never, { record: vi.fn() } as never);

    await expect(
      service.findOne(actor({ role: "SUPERADMIN", schoolId: null }), "inv-1"),
    ).resolves.toMatchObject({ id: "inv-1", schoolId: "school-b" });
  });
});

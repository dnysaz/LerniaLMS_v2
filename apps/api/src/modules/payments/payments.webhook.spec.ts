import { createHash } from "node:crypto";

import { describe, expect, it, vi, afterEach, beforeEach } from "vitest";

import type { MidtransNotification } from "./payments.service.js";
import { PaymentsService } from "./payments.service.js";

function sign(orderId: string, statusCode: string, grossAmount: string) {
  return createHash("sha512")
    .update(`${orderId}${statusCode}${grossAmount}server-key`)
    .digest("hex");
}

function notification(overrides: Partial<MidtransNotification> = {}) {
  const orderId = "ORDER-1";
  const statusCode = "200";
  const grossAmount = "10000.00";

  return {
    order_id: orderId,
    status_code: statusCode,
    gross_amount: grossAmount,
    signature_key: sign(orderId, statusCode, grossAmount),
    transaction_status: "settlement",
    ...overrides,
  };
}

function service() {
  const prisma = {
    paymentOrder: {
      findUnique: async () => null,
    },
  };

  return new PaymentsService(prisma as never);
}

describe("Midtrans webhook signature", () => {
  beforeEach(() => {
    vi.stubEnv("MIDTRANS_SERVER_KEY", "server-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("acknowledges an unknown order with a valid signature", async () => {
    await expect(
      service().handleMidtransNotification(notification()),
    ).resolves.toEqual({ ok: true, ignored: true });
  });

  it("rejects a forged signature", async () => {
    await expect(
      service().handleMidtransNotification(
        notification({ signature_key: "a".repeat(128) }),
      ),
    ).rejects.toThrow("Invalid Midtrans signature");
  });

  it("rejects a malformed signature before touching the database", async () => {
    await expect(
      service().handleMidtransNotification(
        notification({ signature_key: "not-a-signature" }),
      ),
    ).rejects.toThrow("Invalid Midtrans signature");
  });

  it("rejects a notification with missing fields", async () => {
    await expect(
      service().handleMidtransNotification(
        notification({ gross_amount: undefined }),
      ),
    ).rejects.toThrow("Invalid Midtrans notification");
  });

  it("refuses to verify when the server key is not configured", async () => {
    vi.stubEnv("MIDTRANS_SERVER_KEY", "");

    await expect(
      service().handleMidtransNotification(notification()),
    ).rejects.toThrow("Midtrans is not configured");
  });
});

import { describe, expect, it } from "vitest";

import { HealthController } from "./health.controller.js";

function createController() {
  const prisma = { $queryRaw: async () => [] };
  return new HealthController(prisma as never);
}

describe("HealthController public payloads", () => {
  it("does not expose service name, uptime, or timestamps", async () => {
    const controller = createController();

    await expect(controller.check()).resolves.toEqual({ status: "ok" });
    expect(controller.live()).toEqual({ status: "ok" });
    await expect(controller.ready()).resolves.toEqual({ status: "ready" });
  });
});

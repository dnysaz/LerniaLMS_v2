import {
  BadRequestException,
  ForbiddenException,
  Injectable,
} from "@nestjs/common";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import { sortNaturallyBy } from "../../common/utils/natural-sort.js";
import type { UpsertSettingDto } from "./dto/upsert-setting.dto.js";
import { PlatformConfigService } from "./platform-config.service.js";

@Injectable()
export class SettingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly platformConfig: PlatformConfigService,
  ) {}

  async list(actor: AuthenticatedUser) {
    if (!actor.schoolId) throw new ForbiddenException("Account not linked to a school");

    const [school, settings] = await this.prisma.$transaction([
      this.prisma.school.findUnique({
        where: { id: actor.schoolId },
        select: { name: true },
      }),
      this.prisma.schoolSetting.findMany({
        where: { schoolId: actor.schoolId },
      }),
    ]);

    if (!school) {
      return settings;
    }

    // The school record is the source of truth for the institution name.
    // Older rows created before this rule may contain a stale value.
    return settings.map((setting) =>
      setting.key === "schoolName"
        ? { ...setting, value: school.name }
        : setting,
    );
  }

  async upsert(actor: AuthenticatedUser, dto: UpsertSettingDto) {
    if (!actor.schoolId) throw new ForbiddenException("Account not linked to a school");

    if (dto.key === "schoolName") {
      const name = dto.value.trim();

      if (name.length < 2) {
        throw new BadRequestException(
          "Institution name must be at least 2 characters",
        );
      }

      const beforeSchool = await this.prisma.school.findUnique({
        where: { id: actor.schoolId },
        select: { name: true },
      });

      const [setting] = await this.prisma.$transaction([
        this.prisma.schoolSetting.upsert({
          where: { schoolId_key: { schoolId: actor.schoolId, key: dto.key } },
          update: { value: name },
          create: {
            schoolId: actor.schoolId,
            key: dto.key,
            value: name,
          },
        }),
        this.prisma.school.update({
          where: { id: actor.schoolId },
          data: { name },
        }),
      ]);

      if (actor.role === "ADMIN") {
        await this.audit.record({
          actorId: actor.id,
          schoolId: actor.schoolId,
          action: "UPDATE",
          entity: "setting",
          entityId: setting.id,
          before: { key: dto.key, value: beforeSchool?.name ?? null },
          after: { key: dto.key, value: name },
          metadata: { source: "settings.upsert" },
        });
      }

      return setting;
    }

    const existingSetting = await this.prisma.schoolSetting.findUnique({
      where: { schoolId_key: { schoolId: actor.schoolId, key: dto.key } },
      select: { value: true },
    });

    const setting = await this.prisma.schoolSetting.upsert({
      where: { schoolId_key: { schoolId: actor.schoolId, key: dto.key } },
      update: { value: dto.value },
      create: { schoolId: actor.schoolId, key: dto.key, value: dto.value },
    });
    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: actor.schoolId,
        action: "UPDATE",
        entity: "setting",
        entityId: setting.id,
        before: { key: setting.key, value: existingSetting?.value ?? null },
        after: { key: setting.key, value: setting.value },
        metadata: { source: "settings.upsert" },
      });
    }
    return setting;
  }

  async listPlatform(actor: AuthenticatedUser) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can manage platform settings");
    }

    return sortNaturallyBy(
      await this.prisma.platformSetting.findMany(),
      (setting) => setting.key,
    );
  }

  /** Platform settings that may be read without authentication. */
  async listPublicPlatform() {
    const keys = [
      "platformName",
      "supportEmail",
      "maintenanceMode",
      "maintenanceMessage",
      "maintenanceEta",
      "noticeBannerEnabled",
      "noticeBannerTextEn",
      "noticeBannerTextId",
    ];

    return sortNaturallyBy(await this.prisma.platformSetting.findMany({
      where: { key: { in: keys } },
    }), (setting) => setting.key);
  }

  async upsertPlatform(actor: AuthenticatedUser, dto: UpsertSettingDto) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can manage platform settings");
    }

    const before = await this.prisma.platformSetting.findUnique({
      where: { key: dto.key },
      select: { value: true },
    });

    const setting = await this.prisma.platformSetting.upsert({
      where: { key: dto.key },
      update: { value: dto.value },
      create: { key: dto.key, value: dto.value },
    });

    await this.audit.record({
      actorId: actor.id,
      schoolId: null,
      action: "UPDATE",
      entity: "platform_setting",
      entityId: setting.id,
      before: { key: dto.key, value: before?.value ?? null },
      after: { key: setting.key, value: setting.value },
      metadata: { source: "settings.platform" },
    });

    // Runtime consumers cache these values, so drop the cache immediately.
    this.platformConfig.invalidate();

    return setting;
  }
}

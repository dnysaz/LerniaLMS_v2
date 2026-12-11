import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Paginated } from "@lernialms/shared";
import type { Prisma } from "@prisma/client";

import type { AuthenticatedUser } from "../../common/types/authenticated-user.js";
import {
  RESERVED_SCHOOL_SLUGS,
  slugCandidates,
  slugifySchoolName,
} from "../../common/utils/slug.js";
import { PrismaService } from "../../prisma/prisma.service.js";
import { AuditService } from "../audit/audit.service.js";
import type { QuerySchoolsDto } from "./dto/query-schools.dto.js";
import type { UpdateSchoolDto } from "./dto/update-school.dto.js";

export type SchoolBrandDisplay = "both" | "logo" | "name";

function parseBrandDisplay(value: string | null | undefined): SchoolBrandDisplay {
  return value === "logo" || value === "name" ? value : "both";
}

export type SchoolSummary = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  brandDisplay: SchoolBrandDisplay;
  userCount: number;
  createdAt: Date;
  updatedAt: Date;
};

export type SchoolListSummary = SchoolSummary & {
  logoUrl: string | null;
  plan: {
    id: string;
    name: string;
    status: string;
    pricePerStudent: number;
    maxStudents: number;
    cycle: string;
  } | null;
};

export type PublicSchoolProfile = {
  slug: string;
  name: string;
  title: string | null;
  description: string | null;
  logoUrl: string | null;
  brandDisplay: SchoolBrandDisplay;
  heroBgUrl: string | null;
  themeColor: string | null;
  heroText: string | null;
  footerText: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
};

@Injectable()
export class SchoolsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  async current(actor: AuthenticatedUser): Promise<SchoolSummary> {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const school = await this.prisma.school.findUnique({
      where: { id: actor.schoolId },
      include: {
        _count: { select: { users: true } },
        settings: {
          where: { key: { in: ["logoUrl", "brandDisplay"] } },
          select: { key: true, value: true },
        },
      },
    });

    if (!school) {
      throw new NotFoundException("School not found");
    }

    return {
      ...this.toSummary(school),
      logoUrl:
        school.settings.find((setting) => setting.key === "logoUrl")?.value ||
        null,
      brandDisplay: parseBrandDisplay(
        school.settings.find((setting) => setting.key === "brandDisplay")
          ?.value,
      ),
    };
  }

  /**
   * Public school profile used to render the tenant landing and login pages.
   * Returns only branding/contact fields, never private data.
   */
  async publicBySlug(slug: string): Promise<PublicSchoolProfile> {
    const school = await this.prisma.school.findUnique({
      where: { slug },
      include: {
        settings: {
          where: {
            key: {
              in: [
                "title",
                "description",
                "logoUrl",
                "portalLogoUrl",
                "brandDisplay",
                "heroBgUrl",
                "themeColor",
                "heroText",
                "footerText",
                "email",
                "phone",
                "address",
              ],
            },
          },
          select: { key: true, value: true },
        },
      },
    });

    if (!school) {
      throw new NotFoundException("School not found");
    }

    const settings = new Map(
      school.settings.map((setting) => [setting.key, setting.value]),
    );
    const value = (key: string) => settings.get(key)?.trim() || null;

    return {
      slug: school.slug,
      name: school.name,
      title: value("title"),
      description: value("description"),
      // The portal (landing/login) has its own logo, separate from the
      // institution profile logo shown inside the dashboard.
      logoUrl: value("portalLogoUrl"),
      brandDisplay: parseBrandDisplay(value("brandDisplay")),
      heroBgUrl: value("heroBgUrl"),
      themeColor: value("themeColor"),
      heroText: value("heroText"),
      footerText: value("footerText"),
      contactEmail: value("email"),
      contactPhone: value("phone"),
      address: value("address"),
    };
  }

  /**
   * Preview for the registration form: which subdomain would a school with
   * this name receive right now? `available` means the exact name-derived
   * slug is free; otherwise `slug` is the next free candidate. School names
   * themselves may repeat — only subdomains must be unique.
   */
  async slugAvailability(
    name: string,
    opts?: { slug?: string; excludeSchoolId?: string },
  ): Promise<{
    slug: string;
    baseSlug: string;
    available: boolean;
    reserved: boolean;
  }> {
    // Exact-slug check used by the school admin when editing their own
    // subdomain: the school's current slug counts as available for itself.
    if (opts?.slug) {
      const checked = slugifySchoolName(opts.slug);
      const reserved = RESERVED_SCHOOL_SLUGS.has(checked);
      const existing = reserved
        ? null
        : await this.prisma.school.findUnique({
            where: { slug: checked },
            select: { id: true },
          });
      const available =
        !reserved &&
        (!existing || existing.id === opts.excludeSchoolId);

      return { slug: checked, baseSlug: checked, available, reserved };
    }

    const baseSlug = slugifySchoolName(name ?? "");
    const slug = await this.findAvailableSlug(baseSlug);

    return {
      slug,
      baseSlug,
      available: slug === baseSlug,
      reserved: RESERVED_SCHOOL_SLUGS.has(baseSlug),
    };
  }

  private async findAvailableSlug(base: string): Promise<string> {
    for (const candidate of slugCandidates(base)) {
      if (RESERVED_SCHOOL_SLUGS.has(candidate)) {
        continue;
      }
      const existing = await this.prisma.school.findUnique({
        where: { slug: candidate },
        select: { id: true },
      });
      if (!existing) {
        return candidate;
      }
    }
    return base;
  }

  /**
   * Minimal public lookup by stable school id. Used by the /go redirect
   * links in account emails so they keep working when the school slug
   * (subdomain) changes after the email was sent.
   */
  async publicById(id: string): Promise<{ id: string; slug: string; name: string }> {
    const school = await this.prisma.school.findUnique({
      where: { id },
      select: { id: true, slug: true, name: true },
    });

    if (!school) {
      throw new NotFoundException("School not found");
    }

    return school;
  }

  async update(
    actor: AuthenticatedUser,
    dto: UpdateSchoolDto,
  ): Promise<SchoolSummary> {
    if (!actor.schoolId) {
      throw new ForbiddenException("Account not linked to a school");
    }

    const name = dto.name.trim();
    const slug = dto.slug?.trim().toLowerCase();

    if (slug) {
      if (RESERVED_SCHOOL_SLUGS.has(slug)) {
        throw new BadRequestException("That subdomain is reserved");
      }
      const existing = await this.prisma.school.findUnique({
        where: { slug },
        select: { id: true },
      });
      if (existing && existing.id !== actor.schoolId) {
        throw new ConflictException("That subdomain is already taken");
      }
    }

    const before = await this.prisma.school.findUnique({
      where: { id: actor.schoolId },
      select: { name: true, slug: true },
    });

    let school;
    try {
      [school] = await this.prisma.$transaction([
        this.prisma.school.update({
          where: { id: actor.schoolId },
          data: { name, ...(slug ? { slug } : {}) },
          include: { _count: { select: { users: true } } },
        }),
        this.prisma.schoolSetting.upsert({
          where: {
            schoolId_key: { schoolId: actor.schoolId, key: "schoolName" },
          },
          update: { value: name },
          create: {
            schoolId: actor.schoolId,
            key: "schoolName",
            value: name,
          },
        }),
      ]);
    } catch (error) {
      // Unique constraint violation (race) -> 409 instead of 500.
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        (error as { code?: string }).code === "P2002"
      ) {
        throw new ConflictException("That subdomain is already taken");
      }
      throw error;
    }

    if (actor.role === "ADMIN") {
      await this.audit.record({
        actorId: actor.id,
        schoolId: actor.schoolId,
        action: "UPDATE",
        entity: "school",
        entityId: school.id,
        before: { name: before?.name ?? null, slug: before?.slug ?? null },
        after: { name: school.name, slug: school.slug },
        metadata: { source: "schools.update" },
      });
    }

    return this.toSummary(school);
  }

  async rename(
    actor: AuthenticatedUser,
    id: string,
    dto: UpdateSchoolDto,
  ): Promise<SchoolSummary> {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can edit schools");
    }

    const name = dto.name.trim();

    const beforeSchool = await this.prisma.school.findUnique({
      where: { id },
      select: { name: true },
    });

    const [school] = await this.prisma.$transaction([
      this.prisma.school.update({
        where: { id },
        data: { name },
        include: { _count: { select: { users: true } } },
      }),
      this.prisma.schoolSetting.upsert({
        where: { schoolId_key: { schoolId: id, key: "schoolName" } },
        update: { value: name },
        create: { schoolId: id, key: "schoolName", value: name },
      }),
    ]);

    await this.audit.record({
      actorId: actor.id,
      schoolId: id,
      action: "UPDATE",
      entity: "school",
      entityId: school.id,
      before: { name: beforeSchool?.name ?? null },
      after: { name: school.name, slug: school.slug },
      metadata: { source: "schools.rename" },
    });

    return this.toSummary(school);
  }

  async remove(
    actor: AuthenticatedUser,
    id: string,
  ): Promise<{ id: string }> {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can delete schools");
    }

    const existing = await this.prisma.school.findUnique({ where: { id } });

    if (!existing) {
      throw new NotFoundException("School not found");
    }

    await this.prisma.school.delete({ where: { id } });

    await this.audit.record({
      actorId: actor.id,
      schoolId: id,
      action: "DELETE",
      entity: "school",
      entityId: id,
      before: { name: existing.name, slug: existing.slug },
      metadata: { source: "schools.remove" },
    });

    return { id };
  }

  async detail(actor: AuthenticatedUser, id: string) {
    if (actor.role !== "SUPERADMIN") {
      throw new ForbiddenException("Only superadmin can view school details");
    }

    const school = await this.prisma.school.findUnique({
      where: { id },
      include: {
        subscription: { include: { plan: true } },
        users: {
          where: { role: "ADMIN" },
          orderBy: { createdAt: "asc" },
          select: {
            id: true,
            name: true,
            email: true,
            phone: true,
            avatarUrl: true,
            status: true,
            lastLoginAt: true,
            createdAt: true,
          },
        },
        settings: true,
      },
    });

    if (!school) {
      throw new NotFoundException("School not found");
    }

    const [students, teachers, classes, courses] = await Promise.all([
      this.prisma.user.count({ where: { schoolId: id, role: "STUDENT" } }),
      this.prisma.user.count({ where: { schoolId: id, role: "TEACHER" } }),
      this.prisma.class.count({ where: { schoolId: id } }),
      this.prisma.course.count({ where: { schoolId: id } }),
    ]);

    const settings = new Map(
      school.settings.map((setting) => [setting.key, setting.value]),
    );
    const value = (key: string) => settings.get(key)?.trim() || null;

    return {
      id: school.id,
      name: school.name,
      slug: school.slug,
      createdAt: school.createdAt,
      updatedAt: school.updatedAt,
      profile: {
        logoUrl: value("logoUrl"),
        address: value("address"),
        city: value("city"),
        bio: value("bio"),
        email: value("email"),
        phone: value("phone"),
        academicYear: value("academicYear"),
        semester: value("semester"),
      },
      counts: { students, teachers, classes, courses },
      admins: school.users,
      subscription: school.subscription
        ? {
            status: school.subscription.status,
            startedAt: school.subscription.startedAt,
            renewsAt: school.subscription.renewsAt,
            createdAt: school.subscription.createdAt,
            plan: school.subscription.plan,
          }
        : null,
    };
  }

  async list(query: QuerySchoolsDto): Promise<Paginated<SchoolListSummary>> {
    const where: Prisma.SchoolWhereInput = {};

    if (query.search) {
      const search = query.search.trim();
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { slug: { contains: search, mode: "insensitive" } },
      ];
    }

    const [schools, total] = await this.prisma.$transaction([
      this.prisma.school.findMany({
        where,
        include: {
          _count: { select: { users: true } },
          subscription: { include: { plan: true } },
          settings: {
            where: { key: "logoUrl" },
            select: { key: true, value: true },
          },
        },
        orderBy: { createdAt: "desc" },
        skip: query.skip,
        take: query.limit,
      }),
      this.prisma.school.count({ where }),
    ]);

    return {
      items: schools.map((school) => ({
        ...this.toSummary(school),
        logoUrl:
          school.settings.find((setting) => setting.key === "logoUrl")?.value ||
          null,
        plan: school.subscription
          ? {
              id: school.subscription.plan.id,
              name: school.subscription.plan.name,
              status: school.subscription.status,
              pricePerStudent: school.subscription.plan.pricePerStudent,
              maxStudents: school.subscription.plan.maxStudents,
              cycle: school.subscription.plan.cycle,
            }
          : null,
      })),
      total,
      page: query.page,
      limit: query.limit,
    };
  }

  private toSummary(
    school: Prisma.SchoolGetPayload<{
      include: { _count: { select: { users: true } } };
    }>,
  ): SchoolSummary {
    return {
      id: school.id,
      name: school.name,
      slug: school.slug,
      // Filled in by callers that load the logo setting; null means default.
      logoUrl: null,
      brandDisplay: "both",
      userCount: school._count.users,
      createdAt: school.createdAt,
      updatedAt: school.updatedAt,
    };
  }
}

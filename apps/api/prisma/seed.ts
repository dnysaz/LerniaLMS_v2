import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const PASSWORD = "Lemarikaca01#";
const SCHOOL_SLUG = "lernialms";

const ACCOUNTS = [
  {
    email: "sysadmin@lernialms.com",
    name: "Sysadmin LerniaLMS",
    role: "SUPERADMIN",
  },
  {
    email: "admin@lernialms.com",
    name: "Admin LerniaLMS",
    role: "ADMIN",
  },
  {
    email: "teacher@lernialms.com",
    name: "Guru LerniaLMS",
    role: "TEACHER",
  },
  {
    email: "student@lernialms.com",
    name: "Siswa LerniaLMS",
    role: "STUDENT",
  },
] as const;

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const now = new Date();

  let school = await prisma.school.findUnique({
    where: { slug: SCHOOL_SLUG },
  });

  if (!school) {
    school = await prisma.school.create({
      data: {
        name: "Lernia LMS",
        slug: SCHOOL_SLUG,
      },
    });
    console.log(`Created school: ${school.name} (${school.id})`);
  }

  for (const account of ACCOUNTS) {
    const schoolId = account.role === "SUPERADMIN" ? null : school.id;

    const existing = await prisma.user.findFirst({
      where: { email: account.email, role: account.role, schoolId },
      select: { id: true },
    });

    // Email is no longer globally unique: the same address can own an admin
    // and a teacher account. Key the seed account by email + role + school.
    const fields = {
      email: account.email,
      name: account.name,
      passwordHash,
      role: account.role,
      status: "ACTIVE" as const,
      schoolId,
      emailVerifiedAt: now,
    };

    if (existing) {
      await prisma.user.update({
        where: { id: existing.id },
        data: { ...fields, classId: null, studentCode: null },
      });
    } else {
      await prisma.user.create({ data: fields });
    }
    console.log(`Upserted ${account.role} account: ${account.email}`);
  }

  // Seed default school settings for all existing schools
  const schools = await prisma.school.findMany();
  const defaultSettings = [
    { key: "schoolName", value: "" },
    { key: "address", value: "" },
    { key: "bio", value: "" },
    { key: "city", value: "" },
    { key: "email", value: "" },
    { key: "phone", value: "" },
    { key: "academicYear", value: "2026/2027" },
    { key: "semester", value: "Ganjil" },
    { key: "attendanceEmail", value: "true" },
    { key: "assignmentReminders", value: "true" },
    { key: "schoolNews", value: "false" },
    { key: "forcePasswordChange", value: "true" },
    { key: "twoFactorLogin", value: "false" },
  ];

  for (const item of schools) {
    const existingSettings = await prisma.schoolSetting.count({
      where: { schoolId: item.id },
    });

    if (existingSettings === 0) {
      await prisma.schoolSetting.createMany({
        data: defaultSettings.map((s) => ({
          schoolId: item.id,
          key: s.key,
          value: s.key === "schoolName" ? item.name : s.value,
        })),
      });
      console.log(`Created default settings for school: ${item.name} (${item.id})`);
    } else {
      console.log(`Settings already exist for school: ${item.name} (${item.id})`);
    }
  }

  console.log(`Seeding complete. Found ${schools.length} schools.`);
  // Seed default plans/packages
  const defaultPlans = [
    {
      name: "Paket Mini",
      legacyName: "Mini Package",
      pricePerStudent: 9900, // Rp 9.900 per siswa per bulan
      maxStudents: 50,
      maxTeachers: 5,
      taxPercentage: 11,
      isPopular: false,
      features:
        "Dukungan lewat email\nPelatihan gratis via Zoom\nPembayaran 6 atau 12 bulan",
      cycle: "1", // bulanan
    },
    {
      name: "Paket Normal",
      legacyName: "Normal Package",
      pricePerStudent: 7900, // Rp 7.900 per siswa per bulan
      maxStudents: 150,
      maxTeachers: 15,
      maxAdmins: 3,
      taxPercentage: 11,
      isPopular: true,
      features:
        "Dukungan lewat email\nPelatihan gratis via Zoom\nPembayaran 6 atau 12 bulan",
      cycle: "1", // bulanan
    },
    {
      name: "Paket Pro",
      legacyName: "Pro Package",
      pricePerStudent: 5900, // Rp 5.900 per siswa per bulan
      maxStudents: 350,
      maxTeachers: 35,
      maxAdmins: 3,
      taxPercentage: 11,
      isPopular: false,
      features:
        "Dukungan prioritas\nPelatihan gratis via Zoom\nPembayaran 6 atau 12 bulan",
      cycle: "1", // bulanan
    },
    {
      name: "Paket Gratis",
      legacyName: "Free Package",
      pricePerStudent: 0, // Rp 0 per siswa per bulan
      maxStudents: 10,
      maxTeachers: 1,
      taxPercentage: 11,
      isPopular: false,
      features: "Dukungan di dalam aplikasi\nPelatihan gratis via Zoom",
      cycle: "1", // bulanan
    },
  ];

  for (const plan of defaultPlans) {
    // Nama lama berbahasa Inggris diganti agar seed ulang tidak membuat paket ganda.
    const existingPlan = await prisma.plan.findFirst({
      where: { name: { in: [plan.name, plan.legacyName] } },
    });

    if (!existingPlan) {
      await prisma.plan.create({
        data: {
          name: plan.name,
          pricePerStudent: plan.pricePerStudent,
          maxStudents: plan.maxStudents,
          maxTeachers: plan.maxTeachers,
          maxAdmins: plan.maxAdmins ?? 1,
          taxPercentage: plan.taxPercentage,
          isPopular: plan.isPopular,
          features: plan.features,
          cycle: plan.cycle,
        },
      });
      console.log(`Created plan: ${plan.name}`);
    } else {
      await prisma.plan.update({
        where: { id: existingPlan.id },
        data: {
          name: plan.name,
          features: plan.features,
          maxAdmins: plan.maxAdmins ?? 1,
          taxPercentage: plan.taxPercentage,
          isPopular: plan.isPopular,
        },
      });
      console.log(`Updated plan: ${plan.name}`);
    }
  }
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

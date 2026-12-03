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
    name: "Teacher LerniaLMS",
    role: "TEACHER",
  },
  {
    email: "student@lernialms.com",
    name: "Student LerniaLMS",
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

    await prisma.user.upsert({
      where: { email: account.email },
      create: {
        email: account.email,
        name: account.name,
        passwordHash,
        role: account.role,
        status: "ACTIVE",
        schoolId,
        emailVerifiedAt: now,
      },
      update: {
        name: account.name,
        passwordHash,
        role: account.role,
        status: "ACTIVE",
        schoolId,
        classId: null,
        studentCode: null,
        emailVerifiedAt: now,
      },
    });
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
    { key: "semester", value: "Odd" },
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
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

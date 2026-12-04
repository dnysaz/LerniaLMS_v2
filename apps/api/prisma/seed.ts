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
  // Seed default plans/packages
  const defaultPlans = [
    {
      name: "Mini Package",
      pricePerStudent: 9900,  // Rp. 9.900 per student per month
      maxStudents: 50,
      maxTeachers: 5,
      taxPercentage: 11,
      isPopular: false,
      features: "Email Support\nFree Trainee App via Zoom\nPay 6month / 12 Month",
      cycle: "1", // monthly
    },
    {
      name: "Normal Package",
      pricePerStudent: 7900,  // Rp. 7.900 per student per month
      maxStudents: 150,
      maxTeachers: 15,
      maxAdmins: 3,
      taxPercentage: 11,
      isPopular: true,
      features: "Email Support\nFree Trainee App via Zoom\nPay 6month / 12 Month",
      cycle: "1", // monthly
    },
    {
      name: "Pro Package",
      pricePerStudent: 5900,  // Rp. 5.900 per student per month
      maxStudents: 350,
      maxTeachers: 35,
      maxAdmins: 3,
      taxPercentage: 11,
      isPopular: false,
      features: "Priority Support\nFree Trainee App via Zoom\nPay 6month / 12 Month",
      cycle: "1", // monthly
    },
    {
      name: "Free Package",
      pricePerStudent: 0,  // Rp. 0 per student per month
      maxStudents: 10,
      maxTeachers: 1,
      taxPercentage: 11,
      isPopular: false,
      features: "In App Support\nFree Trainee App via Zoom",
      cycle: "1", // monthly
    },
  ];

  for (const plan of defaultPlans) {
    const existingPlan = await prisma.plan.findFirst({
      where: { name: plan.name },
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
        where: { name: plan.name },
        data: {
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

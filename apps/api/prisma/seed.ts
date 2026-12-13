import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

const PASSWORD = "Lemarikaca01#";
const SCHOOL_SLUG = "lernialms";

// Guru dan siswa memakai sandi awal standar: "Lernia" + tahun berjalan.
const ACCOUNT_PASSWORD = `Lernia${new Date().getFullYear()}`;

/** Data uji: 3 kelas dan 10 siswa di sekolah demo. */
const DEMO_CLASSES = [
  { code: "7A", name: "Kelas 7A" },
  { code: "7B", name: "Kelas 7B" },
  { code: "8A", name: "Kelas 8A" },
];

// Siswa ke-1 sampai ke-4 masuk 7A, ke-5 sampai ke-7 masuk 7B, sisanya 8A.
const DEMO_STUDENTS = Array.from({ length: 10 }, (_, index) => ({
  name: `Siswa Demo ${index + 1}`,
  email: `siswademo${index + 1}@lernialms.com`,
  classCode: DEMO_CLASSES[index < 4 ? 0 : index < 7 ? 1 : 2]!.code,
}));

const ACCOUNTS = [
  {
    email: "sysadmin@lernialms.com",
    name: "Sysadmin LerniaLMS",
    role: "SUPERADMIN",
    password: PASSWORD,
  },
  {
    email: "admin@lernialms.com",
    name: "Admin LerniaLMS",
    role: "ADMIN",
    password: PASSWORD,
  },
  {
    email: "teacher@lernialms.com",
    name: "Guru LerniaLMS",
    role: "TEACHER",
    password: ACCOUNT_PASSWORD,
  },
] as const;

async function upsertClass(input: {
  schoolId: string;
  code: string;
  name: string;
  homeroomTeacherId: string | null;
}): Promise<string> {
  const existing = await prisma.class.findFirst({
    where: { schoolId: input.schoolId, code: input.code },
    select: { id: true },
  });

  const data = {
    name: input.name,
    homeroomTeacherId: input.homeroomTeacherId,
    isActive: true,
    deletedAt: null,
  };

  if (existing) {
    await prisma.class.update({ where: { id: existing.id }, data });
    return existing.id;
  }

  const created = await prisma.class.create({
    data: { ...data, schoolId: input.schoolId, code: input.code },
    select: { id: true },
  });
  return created.id;
}

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash(PASSWORD, 12);
  const accountPasswordHash = await bcrypt.hash(ACCOUNT_PASSWORD, 12);
  const now = new Date();
  const year = now.getFullYear();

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
      passwordHash:
        account.password === PASSWORD ? passwordHash : accountPasswordHash,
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

  // Akun siswa tunggal dari seed lama tidak dipakai lagi.
  const legacyStudent = await prisma.user.findFirst({
    where: { email: "student@lernialms.com", role: "STUDENT" },
    select: { id: true },
  });
  if (legacyStudent) {
    try {
      await prisma.user.delete({ where: { id: legacyStudent.id } });
      console.log("Removed old account: student@lernialms.com");
    } catch {
      // Akun yang sudah dipakai (punya kelas atau nilai) tidak dihapus otomatis.
      console.log(
        "Old account student@lernialms.com still has data and was kept.",
      );
    }
  }

  // ----------------------------------------------------------------
  // Data uji: 1 guru, 3 kelas, 10 siswa, semua di sekolah demo di atas.
  // Sandi guru dan siswa: ACCOUNT_PASSWORD. Seed ulang tidak membuat ganda.
  // ----------------------------------------------------------------
  const teacher = await prisma.user.findFirst({
    where: { email: "teacher@lernialms.com", role: "TEACHER", schoolId: school.id },
    select: { id: true },
  });

  const classes = new Map<string, { id: string }>();
  for (const demoClass of DEMO_CLASSES) {
    // Guru yang sama menjadi wali ketiga kelas, supaya semua kelas tampil di
    // akun guru saat uji coba.
    const id = await upsertClass({
      schoolId: school.id,
      code: demoClass.code,
      name: demoClass.name,
      homeroomTeacherId: teacher?.id ?? null,
    });
    classes.set(demoClass.code, { id });
    console.log(`Upserted class: ${demoClass.name} (${demoClass.code})`);
  }

  for (const demoStudent of DEMO_STUDENTS) {
    const classroom = classes.get(demoStudent.classCode)!;

    // Kode siswa dibentuk sama seperti aplikasi: std-<kode kelas>-<nomor>.
    const classStudentIndex = DEMO_STUDENTS.filter(
      (item) => item.classCode === demoStudent.classCode,
    ).indexOf(demoStudent);
    const studentCode = `std-${demoStudent.classCode}-${String(
      classStudentIndex + 1,
    ).padStart(3, "0")}`;

    const fields = {
      email: demoStudent.email,
      name: demoStudent.name,
      passwordHash: accountPasswordHash,
      role: "STUDENT" as const,
      status: "ACTIVE" as const,
      schoolId: school.id,
      classId: classroom.id,
      studentCode,
      entryYear: year,
      emailVerifiedAt: now,
      mustChangePassword: false,
    };

    const existing = await prisma.user.findFirst({
      where: {
        email: demoStudent.email,
        role: "STUDENT",
        schoolId: school.id,
      },
      select: { id: true },
    });

    if (existing) {
      await prisma.user.update({ where: { id: existing.id }, data: fields });
    } else {
      await prisma.user.create({ data: fields });
    }
    console.log(`Upserted student: ${demoStudent.name} (${demoStudent.email})`);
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
  console.log("");
  console.log("Akun uji (satu sekolah, saling terhubung):");
  console.log(`  Admin   : admin@lernialms.com      / ${PASSWORD}`);
  console.log(`  Guru    : teacher@lernialms.com    / ${ACCOUNT_PASSWORD}`);
  console.log(
    `  Siswa   : ${DEMO_STUDENTS[0]!.email} ... ${DEMO_STUDENTS.at(-1)!.email} / ${ACCOUNT_PASSWORD}`,
  );
  console.log("");
  // Seed default plans/packages.
  // Seed hanya mengisi data dasar paket + pajak. "Disarankan", diskon, dan
  // tampil-tidaknya pita diskon sengaja dibiarkan kosong (default false/0)
  // dan diatur sys admin lewat menu Sys Admin > Paket.
  const defaultPlans = [
    {
      name: "Starter",
      legacyName: "Paket Mini",
      pricePerStudent: 9900, // Rp 9.900 per siswa per bulan
      maxStudents: 50,
      maxTeachers: 5,
      maxAdmins: 1,
      cycle: "1", // bulanan
      taxPercentage: 11,
      isPublic: true,
      features:
        "Dukungan lewat email\nPelatihan gratis via Zoom\nPembayaran 6 atau 12 bulan",
    },
    {
      name: "Pro",
      legacyName: "Paket Normal",
      pricePerStudent: 7900, // Rp 7.900 per siswa per bulan
      maxStudents: 150,
      maxTeachers: 15,
      maxAdmins: 3,
      cycle: "1", // bulanan
      taxPercentage: 11,
      isPublic: true,
      features:
        "Dukungan lewat email\nPelatihan gratis via Zoom\nPembayaran 6 atau 12 bulan",
    },
    {
      name: "Enterprise",
      legacyName: "Paket Pro",
      pricePerStudent: 5900, // Rp 5.900 per siswa per bulan
      maxStudents: 350,
      maxTeachers: 35,
      maxAdmins: 3,
      cycle: "1", // bulanan
      taxPercentage: 11,
      isPublic: true,
      features:
        "Dukungan prioritas\nPelatihan gratis via Zoom\nPembayaran 6 atau 12 bulan",
    },
    {
      name: "Free",
      legacyName: "Paket Gratis",
      pricePerStudent: 0, // Rp 0 per siswa per bulan
      maxStudents: 10,
      maxTeachers: 1,
      maxAdmins: 1,
      cycle: "1", // bulanan
      taxPercentage: 11,
      isPublic: true,
      features: "Dukungan di dalam aplikasi\nPelatihan gratis via Zoom",
    },
  ];

  for (const plan of defaultPlans) {
    // Paket baru memakai default kolom: recommended/isPopular/showDiscount = false,
    // discountPercentage = 0.
    const data = {
      name: plan.name,
      pricePerStudent: plan.pricePerStudent,
      maxStudents: plan.maxStudents,
      maxTeachers: plan.maxTeachers,
      maxAdmins: plan.maxAdmins,
      cycle: plan.cycle,
      taxPercentage: plan.taxPercentage,
      isPublic: plan.isPublic,
      features: plan.features,
    };

    // Nama lama berbahasa Inggris diganti agar seed ulang tidak membuat paket ganda.
    const existingPlan = await prisma.plan.findFirst({
      where: { name: { in: [plan.name, plan.legacyName] } },
    });

    if (!existingPlan) {
      await prisma.plan.create({ data });
      console.log(`Created plan: ${plan.name}`);
    } else {
      // Sengaja tidak menyentuh recommended/isPopular/showDiscount/discountPercentage
      // agar pengaturan sys admin tidak tertimpa saat seed dijalankan ulang.
      await prisma.plan.update({ where: { id: existingPlan.id }, data });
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

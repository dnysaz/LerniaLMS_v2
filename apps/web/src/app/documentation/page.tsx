import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Documentation | LerniaLMS",
  description:
    "LerniaLMS documentation: setup guides, role guides, course management, assessments, attendance, and administration.",
};

const sections = [
  {
    title: "Admin Guide",
    icon: "shield" as const,
    items: ["Create and manage your school workspace", "Invite teachers and students (single or CSV bulk)", "Configure classes, academic year, and settings", "Manage subscriptions and billing", "Review audit logs and user status"],
  },
  {
    title: "Teacher Guide",
    icon: "cap" as const,
    items: ["Create courses, modules, and lessons", "Add video links, files, and embeds", "Build quizzes and assignments", "Grade submissions and give feedback", "Take attendance and post announcements"],
  },
  {
    title: "Student Guide",
    icon: "user" as const,
    items: ["Join classes and view enrolled courses", "Complete lessons and track progress", "Submit assignments and take quizzes", "View grades and attendance", "Receive notifications and announcements"],
  },
  {
    title: "Platform Concepts",
    icon: "book-open" as const,
    items: ["Roles: Superadmin, Admin, Teacher, Student", "Course structure: Course → Modules → Lessons", "Assessment types and auto-grading", "Attendance sessions and reports", "Certificates and progress tracking"],
  },
];

export default function DocumentationPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Documentation</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            Everything you need to set up and run LerniaLMS for your institution.
          </p>
        </div>

        <section className="mt-14 grid gap-6 md:grid-cols-2">
          {sections.map((s) => (
            <div key={s.title} className="rounded-2xl border border-line bg-surface p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={s.icon} className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold">{s.title}</h2>
              <ul className="mt-4 space-y-2 text-sm text-mute">
                {s.items.map((it) => (
                  <li key={it} className="flex items-start gap-2">
                    <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                    <span>{it}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">Need more detail?</h2>
          <p className="mt-3 text-mute">
            Our Help Center covers common questions and step-by-step guides. For specific issues,
            contact our support team.
          </p>
          <div className="mt-6 flex flex-wrap gap-4">
            <Link href="/help" className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90">Help Center</Link>
            <Link href="/contact" className="rounded-xl border border-line bg-surface px-6 py-3 font-bold hover:bg-alt">Contact Support</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

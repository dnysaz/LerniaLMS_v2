import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Help Center | LerniaLMS",
  description:
    "Find answers, guides, and support resources for using LerniaLMS. Get help with accounts, courses, assignments, attendance, and more.",
};

const categories = [
  { icon: "user" as const, title: "Getting Started", desc: "Account setup, first login, roles, and onboarding your school.", href: "#getting-started" },
  { icon: "book" as const, title: "Courses & Lessons", desc: "Create courses, modules, lessons, and learning materials.", href: "/documentation" },
  { icon: "quiz" as const, title: "Quizzes & Assignments", desc: "Build assessments, grade submissions, and give feedback.", href: "/documentation" },
  { icon: "users" as const, title: "Attendance & Classes", desc: "Manage class sessions, attendance records, and reports.", href: "/documentation" },
  { icon: "shield" as const, title: "Account & Security", desc: "Passwords, roles, permissions, and account safety.", href: "/security" },
  { icon: "file-text" as const, title: "Billing & Plans", desc: "Pricing, subscriptions, invoices, and plan changes.", href: "/price" },
];

const faqs = [
  { q: "How do I create a school account?", a: "Go to the Register page, fill in your school name, admin details, and email. After verification, you can invite teachers and students from the admin dashboard." },
  { q: "Can I import students in bulk?", a: "Yes. Admins can upload a CSV file from the Users section to create multiple student accounts at once. Each student receives initial credentials by email." },
  { q: "How does attendance tracking work?", a: "Teachers can open a class session and mark each student as present, absent, late, or excused. Attendance records can be exported for reporting." },
  { q: "What file types are supported for uploads?", a: "Images (JPEG, PNG, GIF, WebP) and documents (PDF) are supported for direct uploads. For larger files or videos, paste a link from YouTube, Google Drive, or Canva." },
  { q: "How do I reset my password?", a: "Use the “Forgot password?” link on the login page. We’ll email you a secure reset link. Admins can also send a password reset link to users." },
  { q: "Is LerniaLMS available on mobile?", a: "Yes. LerniaLMS is mobile-responsive and can be installed as a Progressive Web App (PWA) from your browser for an app-like experience." },
];

export default function HelpPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Help Center</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            Guides, answers, and support to help you get the most out of LerniaLMS.
          </p>
        </div>

        <section className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c) => (
            <Link key={c.title} href={c.href} className="rounded-2xl border border-line bg-surface p-6 transition-shadow hover:shadow-lg">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={c.icon} className="h-5 w-5" />
              </div>
              <h2 className="font-bold">{c.title}</h2>
              <p className="mt-2 text-sm text-mute">{c.desc}</p>
            </Link>
          ))}
        </section>

        <section id="getting-started" className="mt-16">
          <h2 className="text-2xl font-bold">Frequently asked questions</h2>
          <div className="mt-6 space-y-4">
            {faqs.map((f) => (
              <details key={f.q} className="rounded-2xl border border-line bg-surface p-6">
                <summary className="cursor-pointer font-bold">{f.q}</summary>
                <p className="mt-3 leading-relaxed text-mute">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-16 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
          <h2 className="text-2xl font-bold">Still need help?</h2>
          <p className="mt-3 text-mute">Our support team is ready to assist you.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <a href="mailto:hello@lernialms.com" className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90">Email Support</a>
            <Link href="/contact" className="rounded-xl border border-line bg-surface px-6 py-3 font-bold hover:bg-alt">Contact Page</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Press | LerniaLMS",
  description:
    "LerniaLMS press resources, company facts, and media contact information for journalists and content creators.",
};

export default function PressPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Press & Media</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            Resources and information for journalists, analysts, and content creators covering
            LerniaLMS and the future of learning management.
          </p>
        </div>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">Company overview</h2>
          <p className="mt-4 leading-relaxed text-mute">
            LerniaLMS is a general-purpose learning management system built for schools,
            universities, training institutes, and course providers. The platform brings
            materials, assignments, quizzes, grades, attendance, announcements, and progress
            tracking into one simple, modern workspace.
          </p>
          <p className="mt-4 leading-relaxed text-mute">
            Our mission is to make education technology accessible and easy to use, so educators
            can focus on teaching and learners can focus on learning.
          </p>
        </section>

        <section className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { value: "120+", label: "Institutions served" },
            { value: "18.4K+", label: "Active learners" },
            { value: "2024", label: "Founded" },
            { value: "99.9%", label: "Uptime target" },
          ].map((s) => (
            <div key={s.label} className="rounded-2xl border border-line bg-surface p-6 text-center">
              <div className="text-3xl font-bold text-brand">{s.value}</div>
              <div className="mt-2 text-sm text-mute">{s.label}</div>
            </div>
          ))}
        </section>
        <p className="mt-3 text-center text-xs text-mute">
          Figures shown are sample data for demonstration.
        </p>

        <section className="mt-10 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">Media inquiries</h2>
          <p className="mt-4 text-mute">
            For interviews, product information, or press assets, please contact our team. We aim
            to respond to media requests within 1–2 business days.
          </p>
          <div className="mt-6 flex flex-col gap-3 text-sm">
            <a href="mailto:press@lernialms.com" className="flex items-center gap-2 font-semibold text-brand hover:underline">
              <Icon name="mail" className="h-4 w-4" /> press@lernialms.com
            </a>
            <a href="mailto:hello@lernialms.com" className="flex items-center gap-2 font-semibold text-brand hover:underline">
              <Icon name="inbox" className="h-4 w-4" /> hello@lernialms.com
            </a>
          </div>
        </section>

        <section className="mt-10 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8">
          <h2 className="text-2xl font-bold">Brand guidelines</h2>
          <p className="mt-4 text-mute">
            When referencing LerniaLMS, please use the full product name “LerniaLMS” (one word,
            LMS capitalized). Do not alter the logo colors or proportions. For official brand
            assets, contact us at <a href="mailto:press@lernialms.com" className="font-semibold text-brand hover:underline">press@lernialms.com</a>.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}

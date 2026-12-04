import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Why Choose LerniaLMS? | Benefits & Advantages",
  description:
    "Discover why schools, universities, and training centers choose LerniaLMS for their learning management needs. Simple, powerful, and affordable.",
};

export default function WhyLerniaPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">
            Why Choose LerniaLMS?
          </h1>
          <p className="mt-6 text-lg text-mute">
            The learning management system built for educators, by educators
          </p>
        </div>

        <div className="mt-16 space-y-16">
          <section>
            <h2 className="text-center text-3xl font-bold">
              Built for Real Classrooms
            </h2>
            <div className="mt-10 grid gap-8 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Icon name="zap" className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-bold">Easy to Use</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Intuitive interface requires minimal training. Teachers can start using
                  LerniaLMS immediately without complicated setup or lengthy onboarding
                  processes.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-green-500/10 text-green-600">
                  <Icon name="check-circle" className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-bold">Complete Solution</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Everything you need in one platform: courses, assignments, grades,
                  attendance, communication, and analytics. No need for multiple tools or
                  integrations.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
                  <Icon name="dollar-sign" className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-bold">Affordable Pricing</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Transparent per-student pricing with no hidden fees. Free plan available
                  for small schools and individual educators. Scale as you grow.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                  <Icon name="shield" className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-bold">Secure & Reliable</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Security-first architecture with encryption in transit, role-based access
                  control, rate limiting, and audit logging. Designed to support
                  GDPR-aligned data handling.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600">
                  <Icon name="smartphone" className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-bold">Mobile First</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Responsive design works perfectly on any device. Progressive web app
                  features enable offline access and native-like experience on mobile.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="inline-flex h-12 w-12 items-center justify-center rounded-xl bg-pink-500/10 text-pink-600">
                  <Icon name="users" className="h-6 w-6" />
                </div>
                <h3 className="mt-4 text-xl font-bold">Excellent Support</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Dedicated customer support team ready to help. Comprehensive
                  documentation, video tutorials, and active community forum.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-3xl bg-gradient-to-br from-brand/5 to-purple-500/5 p-10">
            <h2 className="text-2xl font-bold">Outcomes Institutions Care About</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-3">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Less Administrative Work</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">
                  Attendance, grading, and reporting live in one place, so teachers spend
                  less time on repetitive admin and more time with students.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Clearer Communication</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">
                  Announcements, class boards, and notifications keep students, teachers,
                  and administrators aligned without scattered tools.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Predictable Costs</h3>
                <p className="mt-2 text-sm leading-relaxed text-mute">
                  Transparent per-student pricing makes it easier to plan budgets and adopt
                  the platform across a whole institution.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold">Compare for Yourself</h2>
            <div className="mt-8 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-line">
                    <th className="pb-4">Feature</th>
                    <th className="pb-4 text-center">LerniaLMS</th>
                    <th className="pb-4 text-center text-mute">Traditional LMS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  <tr>
                    <td className="py-4">Setup Time</td>
                    <td className="py-4 text-center">5 minutes</td>
                    <td className="py-4 text-center text-mute">Days to weeks</td>
                  </tr>
                  <tr>
                    <td className="py-4">Mobile Experience</td>
                    <td className="py-4 text-center">Excellent</td>
                    <td className="py-4 text-center text-mute">Limited</td>
                  </tr>
                  <tr>
                    <td className="py-4">Pricing Transparency</td>
                    <td className="py-4 text-center">Clear & Simple</td>
                    <td className="py-4 text-center text-mute">Hidden fees</td>
                  </tr>
                  <tr>
                    <td className="py-4">Support Response</td>
                    <td className="py-4 text-center">&lt; 24 hours</td>
                    <td className="py-4 text-center text-mute">3-5 days</td>
                  </tr>
                  <tr>
                    <td className="py-4">Updates & New Features</td>
                    <td className="py-4 text-center">Weekly</td>
                    <td className="py-4 text-center text-mute">Quarterly</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10 text-center">
            <h2 className="text-3xl font-bold">Ready to Experience the Difference?</h2>
            <p className="mt-4 text-lg text-mute">
              Designed for schools, universities, and training providers of every size
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-xl bg-brand px-8 py-4 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                Start Free Trial — No Credit Card Required
              </Link>
              <Link
                href="/contact"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
              >
                Schedule a Demo
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

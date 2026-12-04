import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "About LerniaLMS | Our Mission & Story",
  description:
    "Learn about LerniaLMS, our mission to transform education through technology, and the team building the future of learning management.",
};

export default function AboutPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">About LerniaLMS</h1>
          <p className="mt-6 text-lg text-mute">
            Transforming education through simple, powerful, and accessible technology
          </p>
        </div>

        <div className="mt-16 space-y-16">
          <section>
            <h2 className="text-3xl font-bold">Our Mission</h2>
            <p className="mt-6 text-lg leading-relaxed text-mute">
              We believe that quality education should be accessible to everyone. LerniaLMS
              was built to empower educators with the tools they need to create engaging
              learning experiences without the complexity and cost of traditional learning
              management systems.
            </p>
            <p className="mt-4 text-lg leading-relaxed text-mute">
              Our mission is to democratize education technology by providing a comprehensive,
              affordable, and user-friendly platform that serves schools, universities,
              training centers, and independent educators worldwide.
            </p>
          </section>

          <section>
            <h2 className="text-3xl font-bold">Our Story</h2>
            <div className="mt-6 space-y-6">
              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="mb-4 inline-block rounded-lg bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                  2024 — The Beginning
                </div>
                <p className="leading-relaxed text-mute">
                  LerniaLMS was founded by a team of educators and engineers frustrated with
                  existing learning management systems. We saw teachers spending more time
                  fighting with software than teaching, and students struggling with
                  confusing interfaces.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="mb-4 inline-block rounded-lg bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                  2025 — First Schools
                </div>
                <p className="leading-relaxed text-mute">
                  After months of development and testing with pilot schools, we launched
                  LerniaLMS publicly. The response was overwhelming—educators loved the
                  simplicity and students appreciated the intuitive design, which helped us
                  grow steadily in our first year.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-8">
                <div className="mb-4 inline-block rounded-lg bg-brand/10 px-3 py-1 text-sm font-bold text-brand">
                  2026 — Scaling Up
                </div>
                <p className="leading-relaxed text-mute">
                  The platform now supports a broad range of institutions and learners. Our
                  sample data reflects 120+ institutions and more than 18,000 active
                  learners. We've added features like certificate generation, mobile-friendly
                  experiences, and productivity tools while keeping our core promise:
                  education technology should be simple and accessible.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">Our Values</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Icon name="users" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">Education First</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Every decision we make prioritizes the learning experience. We build
                  features that help teachers teach better and students learn more
                  effectively.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-green-500/10 text-green-600">
                  <Icon name="zap" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">Simplicity</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Technology should be invisible. We obsess over user experience, removing
                  complexity and friction so educators can focus on what matters most.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
                  <Icon name="globe" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">Accessibility</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Quality education tools shouldn't be reserved for wealthy institutions. We
                  offer transparent, affordable pricing that grows with our customers.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                  <Icon name="shield" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">Trust & Security</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  We handle sensitive educational data with the highest security standards.
                  Privacy and data protection are non-negotiable priorities.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-orange-500/10 text-orange-600">
                  <Icon name="heart" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">Customer Success</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Your success is our success. We provide world-class support and actively
                  listen to feedback to continuously improve our platform.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-pink-500/10 text-pink-600">
                  <Icon name="trending-up" className="h-6 w-6" />
                </div>
                <h3 className="text-xl font-bold">Continuous Innovation</h3>
                <p className="mt-2 leading-relaxed text-mute">
                  Education evolves, and so do we. We ship new features weekly and stay
                  ahead of educational trends and technology advances.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">By the Numbers</h2>
            <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">120+</div>
                <div className="mt-2 text-sm font-semibold text-mute">
                  Institutions Served
                </div>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">18.4K+</div>
                <div className="mt-2 text-sm font-semibold text-mute">Active Learners</div>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">99.9%</div>
                <div className="mt-2 text-sm font-semibold text-mute">Uptime SLA</div>
              </div>
              <div className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-6 text-center">
                <div className="text-4xl font-bold">24/7</div>
                <div className="mt-2 text-sm font-semibold text-mute">Support Available</div>
              </div>
            </div>
            <p className="mt-4 text-center text-xs text-mute">
              Figures shown are sample data for demonstration.
            </p>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10 text-center">
            <h2 className="text-3xl font-bold">Join Our Journey</h2>
            <p className="mt-4 text-lg text-mute">
              Whether you're a teacher, administrator, or student, we'd love to have you as
              part of the LerniaLMS community.
            </p>
            <div className="mt-8 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-xl bg-brand px-8 py-4 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                Get Started Free
              </Link>
              <Link
                href="/contact"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
              >
                Contact Us
              </Link>
              <Link
                href="/careers"
                className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
              >
                View Careers
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

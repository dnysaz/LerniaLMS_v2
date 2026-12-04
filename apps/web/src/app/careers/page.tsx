import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Careers at LerniaLMS | Join Our Team",
  description:
    "Build the future of education with LerniaLMS. Explore open positions and join a team passionate about transforming learning.",
};

export default function CareersPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Careers at LerniaLMS</h1>
          <p className="mt-6 text-lg text-mute">
            Help us transform education through technology
          </p>
        </div>

        <div className="mt-16 space-y-16">
          <section>
            <h2 className="text-3xl font-bold">Why Work With Us?</h2>
            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-brand/10 text-brand">
                  <Icon name="heart" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">Meaningful Impact</h3>
                <p className="mt-2 text-sm text-mute">
                  Your work directly affects how students learn and how teachers teach.
                  See the real-world impact of your efforts in classrooms every day.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
                  <Icon name="zap" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">Early-Stage Product Team</h3>
                <p className="mt-2 text-sm text-mute">
                  Join a small team with real users and a clear mission. You'll have room to
                  shape both the product and the way we work.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-green-500/10 text-green-600">
                  <Icon name="users" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">Great Team Culture</h3>
                <p className="mt-2 text-sm text-mute">
                  Work with passionate, talented people who care about education. We value
                  collaboration, learning, and work-life balance.
                </p>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                  <Icon name="trending-up" className="h-5 w-5" />
                </div>
                <h3 className="font-bold">Career Growth</h3>
                <p className="mt-2 text-sm text-mute">
                  Opportunities to learn, grow, and take on new challenges. We promote from
                  within and invest in professional development.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">Benefits & Perks</h2>
            <div className="mt-8 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="dollar-sign" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">Competitive Salary</h4>
                  <p className="text-sm text-mute">Market-rate compensation with equity options</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="heart" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">Health Coverage</h4>
                  <p className="text-sm text-mute">Comprehensive medical, dental, and vision</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="home" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">Remote-First</h4>
                  <p className="text-sm text-mute">Work from anywhere with flexible hours</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="calendar" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">Unlimited PTO</h4>
                  <p className="text-sm text-mute">Take time off when you need it</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="book" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">Learning Budget</h4>
                  <p className="text-sm text-mute">Annual allowance for courses and conferences</p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-xl border border-line bg-surface p-4">
                <Icon name="coffee" className="mt-1 h-5 w-5 text-brand" />
                <div>
                  <h4 className="font-bold">Equipment Budget</h4>
                  <p className="text-sm text-mute">MacBook Pro, monitors, and home office setup</p>
                </div>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-3xl font-bold">Roles We Hire For</h2>
            <p className="mt-3 text-mute">
              We are not actively hiring for every role below. These examples show the
              kinds of people who thrive on our team — send a general application and we
              will keep it on file.
            </p>
            <div className="mt-8 space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-6 transition-shadow hover:shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">Senior Full-Stack Engineer</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">Engineering</span>
                      <span className="rounded-full bg-alt px-3 py-1">Remote</span>
                      <span className="rounded-full bg-alt px-3 py-1">Full-time</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      Build core platform features with Next.js, NestJS, and PostgreSQL.
                      5+ years experience required.
                    </p>
                  </div>
                  <a
                    href="mailto:careers@lernialms.com?subject=Senior Full-Stack Engineer"
                    className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
                  >
                    Apply Now
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6 transition-shadow hover:shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">Product Designer</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">Design</span>
                      <span className="rounded-full bg-alt px-3 py-1">Remote</span>
                      <span className="rounded-full bg-alt px-3 py-1">Full-time</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      Design intuitive interfaces for educators and students. Experience
                      with EdTech or B2B SaaS preferred.
                    </p>
                  </div>
                  <a
                    href="mailto:careers@lernialms.com?subject=Product Designer"
                    className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
                  >
                    Apply Now
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6 transition-shadow hover:shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">Customer Success Manager</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">Customer Success</span>
                      <span className="rounded-full bg-alt px-3 py-1">Remote</span>
                      <span className="rounded-full bg-alt px-3 py-1">Full-time</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      Help schools succeed with LerniaLMS. Education background and
                      technical skills a plus.
                    </p>
                  </div>
                  <a
                    href="mailto:careers@lernialms.com?subject=Customer Success Manager"
                    className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
                  >
                    Apply Now
                  </a>
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-6 transition-shadow hover:shadow-lg">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <h3 className="text-xl font-bold">DevOps Engineer</h3>
                    <div className="mt-2 flex flex-wrap gap-2 text-sm text-mute">
                      <span className="rounded-full bg-alt px-3 py-1">Engineering</span>
                      <span className="rounded-full bg-alt px-3 py-1">Remote</span>
                      <span className="rounded-full bg-alt px-3 py-1">Full-time</span>
                    </div>
                    <p className="mt-3 text-sm text-mute">
                      Scale our infrastructure and improve deployment pipelines. Experience
                      with Kubernetes and AWS/GCP required.
                    </p>
                  </div>
                  <a
                    href="mailto:careers@lernialms.com?subject=DevOps Engineer"
                    className="whitespace-nowrap rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
                  >
                    Apply Now
                  </a>
                </div>
              </div>
            </div>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10">
            <h2 className="text-2xl font-bold">Don't See Your Role?</h2>
            <p className="mt-4 text-mute">
              We're always looking for talented people to join our team. Send us your
              resume and tell us why you'd be a great fit for LerniaLMS.
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <a
                href="mailto:careers@lernialms.com?subject=General Application"
                className="rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                Send General Application
              </a>
              <Link
                href="/about"
                className="rounded-xl border border-line bg-surface px-6 py-3 font-bold transition-colors hover:bg-alt"
              >
                Learn More About Us
              </Link>
            </div>
          </section>

          <section className="text-center text-sm text-mute">
            <p>
              LerniaLMS is an equal opportunity employer. We celebrate diversity and are
              committed to creating an inclusive environment for all employees.
            </p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

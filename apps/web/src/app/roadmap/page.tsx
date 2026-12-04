import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Product Roadmap | LerniaLMS Future Plans",
  description:
    "See what's coming next for LerniaLMS. Our product roadmap shows planned features and improvements based on user feedback.",
};

export default function RoadmapPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Product Roadmap</h1>
          <p className="mt-6 text-lg text-mute">
            See what we're building next. Features are prioritized based on user feedback
            and educational needs.
          </p>
        </div>

        <div className="mt-16 space-y-12">
          <section>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-green-500/10 text-green-600">
                <Icon name="check-circle" className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold">Recently Launched</h2>
            </div>
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-green-500/20 bg-green-500/5 p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Progressive Web App (PWA) Support</h3>
                    <p className="mt-2 text-sm text-mute">
                      Install LerniaLMS on any device for native-like experience with
                      offline capabilities and push notifications.
                    </p>
                  </div>
                  <span className="rounded-full bg-green-500/10 px-3 py-1 text-xs font-bold text-green-600">
                    Live
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-green-500/20 bg-green-500/5 p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Enhanced Security Features</h3>
                    <p className="mt-2 text-sm text-mute">
                      CSRF protection, account lockout after failed attempts, improved
                      rate limiting, and XSS prevention.
                    </p>
                  </div>
                  <span className="rounded-full bg-green-500/10 px-3 py-1 text-xs font-bold text-green-600">
                    Live
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-green-500/20 bg-green-500/5 p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Certificate Generation</h3>
                    <p className="mt-2 text-sm text-mute">
                      Automatically generate and issue course completion certificates with
                      unique serial numbers and verification.
                    </p>
                  </div>
                  <span className="rounded-full bg-green-500/10 px-3 py-1 text-xs font-bold text-green-600">
                    Live
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-brand/10 text-brand">
                <Icon name="zap" className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold">In Development</h2>
            </div>
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">AI-Powered Grading Assistant</h3>
                    <p className="mt-2 text-sm text-mute">
                      Automated essay grading with AI-powered feedback suggestions to help
                      teachers grade faster and provide more consistent feedback.
                    </p>
                  </div>
                  <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                    Q1 2027
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Video Conferencing Integration</h3>
                    <p className="mt-2 text-sm text-mute">
                      Built-in video calls for virtual classes with screen sharing,
                      recording, and breakout rooms.
                    </p>
                  </div>
                  <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                    Q1 2027
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Advanced Analytics Dashboard</h3>
                    <p className="mt-2 text-sm text-mute">
                      Predictive analytics for student performance, engagement metrics, and
                      early warning systems for at-risk students.
                    </p>
                  </div>
                  <span className="rounded-full bg-brand/10 px-3 py-1 text-xs font-bold text-brand">
                    Q2 2027
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-purple-500/10 text-purple-600">
                <Icon name="calendar" className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold">Planned Features</h2>
            </div>
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Mobile Native Apps</h3>
                    <p className="mt-2 text-sm text-mute">
                      Dedicated iOS and Android apps with offline mode, push notifications,
                      and native integrations.
                    </p>
                  </div>
                  <span className="rounded-full bg-purple-500/10 px-3 py-1 text-xs font-bold text-purple-600">
                    Q2 2027
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Parent Portal Enhancement</h3>
                    <p className="mt-2 text-sm text-mute">
                      Dedicated parent dashboard with real-time progress tracking, direct
                      teacher communication, and mobile notifications.
                    </p>
                  </div>
                  <span className="rounded-full bg-purple-500/10 px-3 py-1 text-xs font-bold text-purple-600">
                    Q3 2027
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Gamification & Badges</h3>
                    <p className="mt-2 text-sm text-mute">
                      Achievement system with badges, leaderboards, and points to increase
                      student engagement and motivation.
                    </p>
                  </div>
                  <span className="rounded-full bg-purple-500/10 px-3 py-1 text-xs font-bold text-purple-600">
                    Q3 2027
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">LMS API & Integrations</h3>
                    <p className="mt-2 text-sm text-mute">
                      Public REST API for third-party integrations with student information
                      systems, payment gateways, and other tools.
                    </p>
                  </div>
                  <span className="rounded-full bg-purple-500/10 px-3 py-1 text-xs font-bold text-purple-600">
                    Q4 2027
                  </span>
                </div>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <div className="flex items-start justify-between">
                  <div>
                    <h3 className="font-bold">Multi-Language Support</h3>
                    <p className="mt-2 text-sm text-mute">
                      Interface translation for Spanish, French, German, Indonesian, and
                      more to serve global institutions.
                    </p>
                  </div>
                  <span className="rounded-full bg-purple-500/10 px-3 py-1 text-xs font-bold text-purple-600">
                    Q4 2027
                  </span>
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-500/10 text-slate-600">
                <Icon name="lightbulb" className="h-5 w-5" />
              </div>
              <h2 className="text-2xl font-bold">Under Consideration</h2>
            </div>
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Learning Pathways</h3>
                <p className="mt-2 text-sm text-mute">
                  Customizable learning paths with prerequisites, branching logic, and
                  adaptive content based on student performance.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Discussion Forums</h3>
                <p className="mt-2 text-sm text-mute">
                  Course-specific discussion boards with threaded conversations, moderation
                  tools, and peer-to-peer learning.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Content Marketplace</h3>
                <p className="mt-2 text-sm text-mute">
                  Library of ready-made course templates, lesson plans, and educational
                  resources created by educators.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Blockchain Certificates</h3>
                <p className="mt-2 text-sm text-mute">
                  Verifiable certificates stored on blockchain for permanent,
                  tamper-proof credential verification.
                </p>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-brand/20 bg-brand/5 p-8">
            <h2 className="text-2xl font-bold">Want to Influence Our Roadmap?</h2>
            <p className="mt-4 text-mute">
              We prioritize features based on user feedback and real educational needs. Your
              input shapes what we build next.
            </p>
            <div className="mt-6 flex flex-wrap gap-4">
              <Link
                href="/contact"
                className="rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                Share Your Feedback
              </Link>
              <Link
                href="/community"
                className="rounded-xl border border-line bg-surface px-6 py-3 font-bold transition-colors hover:bg-alt"
              >
                Join Community Discussion
              </Link>
            </div>
          </section>

          <section className="text-center text-sm text-mute">
            <p>
              <strong>Note:</strong> Features and timelines are subject to change based on
              development priorities, user feedback, and technical considerations. This
              roadmap is updated quarterly.
            </p>
            <p className="mt-2">Last updated: December 2026</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

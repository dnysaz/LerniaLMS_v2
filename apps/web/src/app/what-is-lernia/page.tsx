import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "What is LerniaLMS? | Learning Management System",
  description:
    "LerniaLMS is a comprehensive learning management system designed for schools, universities, and training institutes to manage courses, assignments, grades, and attendance.",
};

export default function WhatIsLerniaPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">
            What is LerniaLMS?
          </h1>
          <p className="mt-6 text-lg text-mute">
            A comprehensive learning management system built for modern education
          </p>
        </div>

        <div className="mt-16 space-y-12">
          <section>
            <h2 className="text-2xl font-bold">Overview</h2>
            <p className="mt-4 leading-relaxed text-mute">
              LerniaLMS is a general-purpose learning management system designed to streamline
              educational operations for schools, universities, training institutes, and
              course providers. It brings together course materials, assignments, grading,
              attendance tracking, and communication tools in one unified platform.
            </p>
            <p className="mt-4 leading-relaxed text-mute">
              Built with modern web technologies, LerniaLMS offers a responsive, intuitive
              interface that works seamlessly across all devices, enabling educators and
              learners to stay connected whether they're in the classroom or learning remotely.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-bold">Core Features</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-2">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Course Management</h3>
                <p className="mt-2 text-sm text-mute">
                  Create and organize courses with lessons, videos, documents, and
                  multimedia content. Structure curriculum by classes and schedules.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Assignments & Quizzes</h3>
                <p className="mt-2 text-sm text-mute">
                  Build assessments with multiple question types, set deadlines, auto-grade
                  submissions, and provide detailed feedback to students.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Attendance Tracking</h3>
                <p className="mt-2 text-sm text-mute">
                  Record and monitor student attendance with daily class sessions,
                  automated reminders, and comprehensive attendance reports.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Grade Management</h3>
                <p className="mt-2 text-sm text-mute">
                  Manage grading with customizable rubrics, gradebook views, progress
                  tracking, and automated parent/student notifications.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Communication Tools</h3>
                <p className="mt-2 text-sm text-mute">
                  Announcements, notifications, class boards, and direct messaging keep
                  everyone informed and engaged.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Analytics & Reports</h3>
                <p className="mt-2 text-sm text-mute">
                  Track student performance, course completion rates, attendance trends,
                  and generate detailed reports for stakeholders.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold">Who Uses LerniaLMS?</h2>
            <div className="mt-6 space-y-4">
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">K-12 Schools</h3>
                <p className="mt-2 text-sm text-mute">
                  Elementary, middle, and high schools use LerniaLMS to manage daily
                  classes, track student progress, and facilitate parent communication.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Universities & Colleges</h3>
                <p className="mt-2 text-sm text-mute">
                  Higher education institutions leverage LerniaLMS for course delivery,
                  large enrollment management, and academic administration.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Training Centers</h3>
                <p className="mt-2 text-sm text-mute">
                  Professional development and vocational training institutes use LerniaLMS
                  for skills-based courses and certification programs.
                </p>
              </div>
              <div className="rounded-2xl border border-line bg-surface p-6">
                <h3 className="font-bold">Online Course Providers</h3>
                <p className="mt-2 text-sm text-mute">
                  E-learning businesses and individual educators deliver online courses
                  with comprehensive student management tools.
                </p>
              </div>
            </div>
          </section>

          <section>
            <h2 className="text-2xl font-bold">Technology Stack</h2>
            <p className="mt-4 leading-relaxed text-mute">
              LerniaLMS is built with cutting-edge web technologies to ensure performance,
              security, and scalability. The platform uses modern authentication, real-time
              updates, and cloud infrastructure to deliver a reliable experience for
              thousands of concurrent users.
            </p>
            <p className="mt-4 leading-relaxed text-mute">
              With mobile-responsive design, progressive web app capabilities, and offline
              support, LerniaLMS works wherever learning happens.
            </p>
          </section>

          <section className="rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
            <h2 className="text-2xl font-bold">Ready to Get Started?</h2>
            <p className="mt-4 text-mute">
              Join thousands of educators already using LerniaLMS to transform their
              teaching experience.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-4">
              <Link
                href="/register"
                className="rounded-xl bg-brand px-6 py-3 font-bold text-onb transition-colors hover:bg-brand/90"
              >
                Start Free Trial
              </Link>
              <Link
                href="/price"
                className="rounded-xl border border-line bg-surface px-6 py-3 font-bold transition-colors hover:bg-alt"
              >
                View Pricing
              </Link>
            </div>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

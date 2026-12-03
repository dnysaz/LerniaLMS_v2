import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

type Info = { title: string; description: string; sections: { heading: string; body: string }[] };

const pages: Record<string, Info> = {
  about: {
    title: "About LerniaLMS",
    description: "A general-purpose learning management system for every institution.",
    sections: [
      { heading: "Our mission", body: "Make quality online learning accessible to schools, universities, training institutes, and course providers." },
      { heading: "What we do", body: "We provide tools for courses, quizzes, assignments, attendance, grades, and certificates in one place." },
    ],
  },
  contact: {
    title: "Contact us",
    description: "We are here to help.",
    sections: [
      { heading: "Email", body: "hello@lernialms.com" },
      { heading: "Customer support", body: "cs@lernialms.com" },
      { heading: "Response time", body: "We reply within one business day." },
    ],
  },
  help: {
    title: "Help center",
    description: "Quick answers and guides.",
    sections: [
      { heading: "Getting started", body: "Register your institution, create accounts, and publish your first course." },
      { heading: "FAQ", body: "See the FAQ section on the homepage for common questions." },
    ],
  },
  blog: {
    title: "Blog",
    description: "News, tips, and product updates.",
    sections: [
      { heading: "Latest", body: "New features, best practices, and stories from institutions using LerniaLMS." },
    ],
  },
  careers: {
    title: "Careers",
    description: "Join the LerniaLMS team.",
    sections: [
      { heading: "Open roles", body: "We are always looking for engineers, designers, and educators." },
      { heading: "Apply", body: "Send your CV to hello@lernialms.com." },
    ],
  },
  status: {
    title: "System status",
    description: "Current status of LerniaLMS services.",
    sections: [
      { heading: "API & gateway", body: "Operational" },
      { heading: "Database", body: "Operational" },
      { heading: "Storage", body: "Operational" },
    ],
  },
  roadmap: {
    title: "Roadmap",
    description: "What is coming next.",
    sections: [
      { heading: "In progress", body: "Mobile app, advanced analytics, and integrations." },
      { heading: "Planned", body: "SCORM support, SSO, and multi-language." },
    ],
  },
  partners: {
    title: "Partners",
    description: "Partner with LerniaLMS.",
    sections: [
      { heading: "Become a partner", body: "Contact us at hello@lernialms.com to explore partnership opportunities." },
    ],
  },
  press: {
    title: "Press",
    description: "Press kit and media resources.",
    sections: [
      { heading: "Media inquiries", body: "hello@lernialms.com" },
    ],
  },
  community: {
    title: "Community",
    description: "Join the LerniaLMS community.",
    sections: [
      { heading: "Forum", body: "Connect with other institutions and educators." },
    ],
  },
  documentation: {
    title: "Documentation",
    description: "Guides and API reference.",
    sections: [
      { heading: "Getting started", body: "Step-by-step guides for admins, teachers, and students." },
    ],
  },
  "cookie-policy": {
    title: "Cookie policy",
    description: "How we use cookies.",
    sections: [
      { heading: "Cookies", body: "We use essential cookies for authentication and preferences." },
    ],
  },
  security: {
    title: "Security",
    description: "How we keep your data safe.",
    sections: [
      { heading: "Encryption", body: "Data is encrypted in transit and at rest." },
      { heading: "Access", body: "Role-based access control protects your data." },
    ],
  },
  gdpr: {
    title: "GDPR",
    description: "Data protection and privacy rights.",
    sections: [
      { heading: "Your rights", body: "You can request access, correction, or deletion of your data." },
    ],
  },
  "what-is-lernia": {
    title: "What is Lernia?",
    description: "A general-purpose learning management system.",
    sections: [
      { heading: "Overview", body: "LerniaLMS helps institutions run courses, quizzes, assignments, attendance, grades, and certificates in one place." },
    ],
  },
  "why-lernia": {
    title: "Why Lernia?",
    description: "Simple, flexible, and affordable.",
    sections: [
      { heading: "Reasons", body: "Easy to use, role-based dashboards, per-student pricing, and works for any institution." },
    ],
  },
};

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const info = pages[slug];
  return { title: info ? info.title : "Page not found" };
}

export default async function InfoPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const info = pages[slug];
  if (!info) {
    return (
      <>
        <LandingEffects />
        <Header />
        <main className="mx-auto max-w-3xl px-6 py-32 text-center">
          <h1 className="f text-3xl font-bold">Page not found</h1>
          <Link href="/" className="mt-4 inline-block text-brand hover:underline">
            Back home
          </Link>
        </main>
        <Footer />
      </>
    );
  }
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-3xl font-bold">{info.title}</h1>
        <p className="mt-4 text-mute">{info.description}</p>
        {info.sections.map((s) => (
          <section key={s.heading} className="mt-8">
            <h2 className="text-xl font-bold">{s.heading}</h2>
            <p className="mt-2 text-mute">{s.body}</p>
          </section>
        ))}
        <div className="mt-10">
          <Link href="/" className="text-brand hover:underline">
            ← Back home
          </Link>
        </div>
      </main>
      <Footer />
    </>
  );
}

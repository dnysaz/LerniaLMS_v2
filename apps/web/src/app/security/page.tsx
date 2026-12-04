import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Security | LerniaLMS",
  description:
    "Learn about LerniaLMS security practices, data protection, authentication safeguards, and how to report vulnerabilities.",
};

const practices = [
  { icon: "lock" as const, title: "Encryption in Transit", desc: "All traffic is served over HTTPS/TLS to protect data between your browser and our servers." },
  { icon: "shield" as const, title: "Secure Authentication", desc: "Password hashing with bcrypt, JWT access tokens, refresh token rotation, and optional Google OAuth." },
  { icon: "user" as const, title: "Role-Based Access Control", desc: "Granular permissions for Superadmin, Admin, Teacher, and Student roles to limit data access appropriately." },
  { icon: "server" as const, title: "Infrastructure Hardening", desc: "Security headers (CSP, HSTS, frameguard), rate limiting, CSRF protection, and input validation." },
  { icon: "file-text" as const, title: "Audit & Monitoring", desc: "Audit logging for sensitive actions and monitoring to detect suspicious activity." },
  { icon: "check-circle" as const, title: "Account Protections", desc: "Account lockout after repeated failed logins, secure password reset flows, and email verification." },
];

export default function SecurityPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Security at LerniaLMS</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            We take the security of your institution's data seriously. Here’s how we protect the LerniaLMS platform.
          </p>
        </div>

        <section className="mt-14 grid gap-6 md:grid-cols-2">
          {practices.map((p) => (
            <div key={p.title} className="rounded-2xl border border-line bg-surface p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={p.icon} className="h-5 w-5" />
              </div>
              <h2 className="font-bold">{p.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-mute">{p.desc}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">Report a vulnerability</h2>
          <p className="mt-4 leading-relaxed text-mute">
            If you discover a security issue, please report it responsibly. Email us at{" "}
            <a href="mailto:security@lernialms.com" className="font-semibold text-brand hover:underline">security@lernialms.com</a>{" "}
            with details and steps to reproduce. We will acknowledge your report and work to resolve valid issues promptly.
          </p>
          <p className="mt-4 text-sm text-mute">Please do not publicly disclose vulnerabilities before we have had a chance to investigate and remediate.</p>
        </section>
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "System Status | LerniaLMS",
  description:
    "Current operational status of LerniaLMS services including web app, API, authentication, and file storage.",
};

const services = [
  { name: "Web Application", status: "Operational", note: "Dashboard, landing pages, and user interfaces" },
  { name: "API", status: "Operational", note: "Core REST API for all platform operations" },
  { name: "Authentication", status: "Operational", note: "Login, registration, sessions, and OAuth" },
  { name: "File Storage", status: "Operational", note: "Uploads, documents, and media delivery" },
  { name: "Email Delivery", status: "Operational", note: "Transactional emails and notifications" },
  { name: "Database", status: "Operational", note: "Primary data store and backups" },
];

export default function StatusPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">System Status</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            Current operational status for LerniaLMS services.
          </p>
        </div>

        <section className="mt-14 rounded-2xl border border-green-500/20 bg-green-500/5 p-6 text-center">
          <div className="inline-flex items-center gap-2 font-bold text-green-600">
            <Icon name="check-circle" className="h-5 w-5" />
            All Systems Operational
          </div>
          <p className="mt-2 text-sm text-mute">No active incidents reported.</p>
        </section>

        <section className="mt-8 space-y-4">
          {services.map((s) => (
            <div key={s.name} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5">
              <div>
                <p className="font-bold">{s.name}</p>
                <p className="text-sm text-mute">{s.note}</p>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/10 px-3 py-1 text-xs font-bold text-green-600">
                <span className="h-2 w-2 rounded-full bg-green-500" />
                {s.status}
              </span>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">Incident history</h2>
          <p className="mt-3 text-mute">No incidents in the past 90 days.</p>
          <p className="mt-6 text-sm text-mute">
            If you are experiencing an issue not reflected here, please contact{" "}
            <a href="mailto:hello@lernialms.com" className="font-semibold text-brand hover:underline">hello@lernialms.com</a>.
          </p>
        </section>
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "GDPR | LerniaLMS",
  description:
    "LerniaLMS commitment to GDPR compliance, data subject rights, and how we handle personal data for EU users.",
};

export default function GdprPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-4xl font-bold">GDPR Compliance</h1>
        <p className="mt-4 text-mute">Last updated: December 4, 2026</p>

        <div className="mt-10 space-y-8 leading-relaxed text-mute">
          <section>
            <h2 className="text-xl font-bold text-ink">Our commitment</h2>
            <p className="mt-3">LerniaLMS is committed to protecting the personal data of users in the European Union in accordance with the General Data Protection Regulation (GDPR). We act as a data processor for school-managed data and as a data controller for account and platform data we collect directly.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">Data subject rights</h2>
            <p className="mt-3">Under GDPR, you have the right to:</p>
            <ul className="mt-3 list-disc space-y-2 pl-6">
              <li><strong className="text-ink">Access</strong> - request a copy of personal data we hold about you.</li>
              <li><strong className="text-ink">Rectification</strong> - request correction of inaccurate data.</li>
              <li><strong className="text-ink">Erasure</strong> - request deletion of your personal data, subject to legal obligations.</li>
              <li><strong className="text-ink">Restriction</strong> - request limited processing in certain circumstances.</li>
              <li><strong className="text-ink">Portability</strong> - receive your data in a structured, machine-readable format.</li>
              <li><strong className="text-ink">Objection</strong> - object to processing based on legitimate interests.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">Data processing</h2>
            <p className="mt-3">We process personal data only for legitimate educational and platform purposes: providing the LMS service, managing accounts, communication, security, and service improvement. We do not sell personal data.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">Data retention & deletion</h2>
            <p className="mt-3">We retain data for as long as necessary to provide the service or as required by law. Institutions can request deletion of school data upon account termination, subject to backup retention policies.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">Contact our DPO</h2>
            <p className="mt-3">For GDPR-related requests or questions, contact us at <a href="mailto:privacy@lernialms.com" className="font-semibold text-brand hover:underline">privacy@lernialms.com</a>. We will respond within the timelines required by applicable law.</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

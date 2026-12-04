import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Partners | LerniaLMS",
  description:
    "Partner with LerniaLMS to deliver better learning experiences. Explore integration, reseller, and strategic partnership opportunities.",
};

const partnerTypes = [
  {
    icon: "briefcase" as const,
    title: "Reseller Partners",
    desc: "Help schools and training organizations adopt LerniaLMS in your region. Earn competitive margins, get sales enablement, and receive dedicated partner support.",
  },
  {
    icon: "globe" as const,
    title: "Integration Partners",
    desc: "Connect your product to LerniaLMS through our platform capabilities. Build integrations for payments, content, analytics, or communication tools.",
  },
  {
    icon: "school" as const,
    title: "Education Partners",
    desc: "Collaborate on curriculum delivery, teacher training, or institutional rollouts. Ideal for education consultants, foundations, and networks.",
  },
  {
    icon: "handshake" as const,
    title: "Strategic Partners",
    desc: "Work with us on larger initiatives such as regional deployments, content programs, or co-marketing for the education sector.",
  },
];

export default function PartnersPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Partner with LerniaLMS</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            We work with organizations that share our mission to make learning management simple,
            accessible, and effective for every institution.
          </p>
        </div>

        <section className="mt-16 grid gap-6 md:grid-cols-2">
          {partnerTypes.map((p) => (
            <div key={p.title} className="rounded-2xl border border-line bg-surface p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={p.icon} className="h-6 w-6" />
              </div>
              <h2 className="text-xl font-bold">{p.title}</h2>
              <p className="mt-2 leading-relaxed text-mute">{p.desc}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-3xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-10">
          <h2 className="text-2xl font-bold">Why partner with us</h2>
          <ul className="mt-6 grid gap-4 sm:grid-cols-2">
            {[
              "Growing product with active institutions and learners",
              "Transparent pricing and clear partner terms",
              "Dedicated partner contact and onboarding support",
              "Co-marketing opportunities for qualified partners",
              "Product roadmap shaped by real education needs",
              "Secure, modern platform built for scale",
            ].map((item) => (
              <li key={item} className="flex items-start gap-3 text-mute">
                <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16 text-center">
          <h2 className="text-3xl font-bold">Become a partner</h2>
          <p className="mx-auto mt-4 max-w-xl text-mute">
            Tell us about your organization and how you’d like to collaborate. Our team will get
            back to you within 2 business days.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-4">
            <a
              href="mailto:partners@lernialms.com?subject=Partnership%20Inquiry"
              className="rounded-xl bg-brand px-8 py-4 font-bold text-onb transition-colors hover:bg-brand/90"
            >
              Contact Partnerships
            </a>
            <Link
              href="/contact"
              className="rounded-xl border border-line bg-surface px-8 py-4 font-bold transition-colors hover:bg-alt"
            >
              General Contact
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

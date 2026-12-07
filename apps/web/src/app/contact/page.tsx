import type { Metadata } from "next";

import { ContactForm } from "@/components/landing/ContactForm";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { Icon } from "@/components/ui/Icon";

export const metadata: Metadata = {
  title: "Contact Us | LerniaLMS Support & Sales",
  description:
    "Get in touch with LerniaLMS for sales inquiries, technical support, partnerships, or general questions. We're here to help.",
};

export default function ContactPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-5xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">Contact Us</h1>
          <p className="mt-6 text-lg text-mute">
            We're here to help. Reach out for sales, support, or general inquiries.
          </p>
        </div>

        <div className="mt-16 grid gap-8 lg:grid-cols-2">
          <div className="space-y-8">
            <section className="rounded-2xl border border-line bg-surface p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name="inbox" className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold">General Inquiries</h2>
              <p className="mt-3 text-mute">
                Questions about LerniaLMS, pricing, or features
              </p>
              <a
                href="mailto:hello@lernialms.com"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-brand hover:underline"
              >
                hello@lernialms.com
                <Icon name="arrow-right" className="h-4 w-4" />
              </a>
            </section>

            <section className="rounded-2xl border border-line bg-surface p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-green-500/10 text-green-600">
                <Icon name="headphones" className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold">Customer Support</h2>
              <p className="mt-3 text-mute">
                Technical issues, account help, or how-to questions
              </p>
              <a
                href="mailto:hello@lernialms.com"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-brand hover:underline"
              >
                hello@lernialms.com
                <Icon name="arrow-right" className="h-4 w-4" />
              </a>
              <p className="mt-4 text-sm text-mute">
                Average response time: &lt; 24 hours
              </p>
            </section>

            <section className="rounded-2xl border border-line bg-surface p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-purple-500/10 text-purple-600">
                <Icon name="briefcase" className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold">Sales & Enterprise</h2>
              <p className="mt-3 text-mute">
                Custom pricing, volume licenses, and enterprise solutions
              </p>
              <a
                href="mailto:hello@lernialms.com"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-brand hover:underline"
              >
                hello@lernialms.com
                <Icon name="arrow-right" className="h-4 w-4" />
              </a>
            </section>

            <section className="rounded-2xl border border-line bg-surface p-8">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-500/10 text-blue-600">
                <Icon name="handshake" className="h-6 w-6" />
              </div>
              <h2 className="text-2xl font-bold">Partnerships</h2>
              <p className="mt-3 text-mute">
                Integration partners, resellers, and strategic collaborations
              </p>
              <a
                href="mailto:hello@lernialms.com"
                className="mt-4 inline-flex items-center gap-2 font-semibold text-brand hover:underline"
              >
                hello@lernialms.com
                <Icon name="arrow-right" className="h-4 w-4" />
              </a>
            </section>
          </div>

          <div className="space-y-8">
            <ContactForm />
          </div>
        </div>
      </main>
      <Footer />
    </>
  );
}

import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Terms and conditions",
};

export default function TermsPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-3xl font-bold">Terms and conditions</h1>
        <p className="mt-4 text-mute">
          By using LerniaLMS you agree to these terms. LerniaLMS is a general
          learning management system available to schools, universities, training
          institutes, and course providers.
        </p>
        <h2 className="mt-8 text-xl font-bold">Use of service</h2>
        <p className="mt-2 text-mute">
          You are responsible for the accounts you create and the content you
          publish. Do not misuse the platform or attempt to access data that does
          not belong to you.
        </p>
        <h2 className="mt-8 text-xl font-bold">Billing</h2>
        <p className="mt-2 text-mute">
          Paid plans are billed per active student per month. You may upgrade or
          cancel at any time.
        </p>
        <h2 className="mt-8 text-xl font-bold">Contact</h2>
        <p className="mt-2 text-mute">
          Questions about these terms: hello@lernialms.com
        </p>
      </main>
      <Footer />
    </>
  );
}

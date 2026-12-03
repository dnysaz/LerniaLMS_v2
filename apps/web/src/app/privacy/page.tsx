import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Privacy policy",
};

export default function PrivacyPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-3xl font-bold">Privacy policy</h1>
        <p className="mt-4 text-mute">
          LerniaLMS respects your privacy. We collect only the data needed to
          provide the learning management service.
        </p>
        <h2 className="mt-8 text-xl font-bold">Data we collect</h2>
        <p className="mt-2 text-mute">
          Account details, course progress, attendance, and usage analytics.
        </p>
        <h2 className="mt-8 text-xl font-bold">How we use data</h2>
        <p className="mt-2 text-mute">
          To deliver the service, improve features, and provide support. We do
          not sell personal data.
        </p>
        <h2 className="mt-8 text-xl font-bold">Contact</h2>
        <p className="mt-2 text-mute">
          Privacy questions: hello@lernialms.com
        </p>
      </main>
      <Footer />
    </>
  );
}

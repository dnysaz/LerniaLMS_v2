import type { Metadata } from "next";

import { Cta } from "@/components/landing/Cta";
import { Faq } from "@/components/landing/Faq";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { Pricing } from "@/components/landing/Pricing";

export const metadata: Metadata = {
  title: "Pricing",
  description:
    "LerniaLMS pricing per student per month with Free, Basic, Premium, and Pro plans. The more students, the cheaper per student.",
};

export default function PricePage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main>
        <section className="band b-pricing">
          <div className="wrap mx-auto max-w-[1600px] px-6 pb-4 pt-36 sm:pt-44 lg:px-14">
            <span className="rv inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold text-mute">
              <i className="h-2 w-2 rounded-full bg-sun" />
              Free for the first 10 students
            </span>
            <h1 className="rv mt-6 max-w-3xl text-4xl font-bold leading-[1.05] sm:text-6xl">
              Simple pricing, per student, per month.
            </h1>
            <p className="rv mt-5 max-w-xl text-lg text-mute">
              Pay per number of students, billed monthly. The more students,
              the cheaper per student.
            </p>
          </div>
        </section>

        <Pricing showIntro={false} />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </>
  );
}

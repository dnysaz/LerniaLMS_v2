import { Cta } from "@/components/landing/Cta";
import { Faq } from "@/components/landing/Faq";
import { Features } from "@/components/landing/Features";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { Pricing } from "@/components/landing/Pricing";
import { Quote } from "@/components/landing/Quote";
import { Roles } from "@/components/landing/Roles";

export default function HomePage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main>
        <Hero />
        <p className="mx-auto max-w-3xl px-5 py-12 text-center text-sm font-semibold text-mute">
          Trusted by schools, universities, and training centers (sample data): 120+
          institutions, 18,400 active learners.
        </p>
        <Features />
        <Roles />
        <Pricing />
        <Quote />
        <Faq />
        <Cta />
      </main>
      <Footer />
    </>
  );
}

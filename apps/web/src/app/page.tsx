import type { Metadata } from "next";
import { headers } from "next/headers";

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
import { SchoolLanding } from "@/components/landing/SchoolLanding";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1"
).replace(/\/$/, "");

type MetaSchool = {
  name: string;
  title: string | null;
  description: string | null;
  footerText: string | null;
};

async function fetchSchoolMeta(slug: string): Promise<MetaSchool | null> {
  try {
    const res = await fetch(`${API_URL}/public/schools/${encodeURIComponent(slug)}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    return (await res.json()) as MetaSchool;
  } catch {
    return null;
  }
}

function HomePage() {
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

export async function generateMetadata(): Promise<Metadata> {
  const slug = (await headers()).get("x-school-slug");

  if (slug) {
    const school = await fetchSchoolMeta(slug);
    if (school) {
      const title = school.title?.trim() || school.name;
      const description =
        school.description?.trim() || school.footerText?.trim() || undefined;
      return { title, description };
    }
  }

  return {
    title: "LerniaLMS",
    description:
      "A general-purpose learning management system for schools, universities, and training centers.",
  };
}

export default async function Page() {
  const slug = (await headers()).get("x-school-slug");

  if (slug) {
    return <SchoolLanding slug={slug} />;
  }

  return <HomePage />;
}
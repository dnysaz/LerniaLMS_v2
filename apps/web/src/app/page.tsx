import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";

import { Cta } from "@/components/landing/Cta";
import { Faq } from "@/components/landing/Faq";
import { Features } from "@/components/landing/Features";
import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Hero } from "@/components/landing/Hero";
import { LandingEffects } from "@/components/landing/LandingEffects";
import { MaintenanceGate } from "@/components/landing/MaintenanceGate";
import { getPublicPlatformSettings } from "@/lib/platformSettings";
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

async function HomePage() {
  const [t, platform] = await Promise.all([
    getTranslations("landing.home"),
    getPublicPlatformSettings(),
  ]);

  // Branding comes from platform settings so the superadmin can rename the
  // product without a deploy.
  const platformName = platform.platformName || "LerniaLMS";
  const siteUrl = (platform.webUrl || "https://lernialms.com").replace(/\/$/, "");

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${siteUrl}/#organization`,
        name: platformName,
        url: siteUrl,
        logo: `${siteUrl}/logo512.png`,
      },
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        name: platformName,
        url: siteUrl,
        inLanguage: ["id", "en"],
        publisher: { "@id": `${siteUrl}/#organization` },
      },
      {
        "@type": "SoftwareApplication",
        name: platformName,
        url: siteUrl,
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        description: t("meta.description"),
        offers: { "@type": "Offer", price: "0", priceCurrency: "IDR" },
        publisher: { "@id": `${siteUrl}/#organization` },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <MaintenanceGate />
      <LandingEffects />
      <Header />
      <main>
        <Hero />
        <p className="mx-auto max-w-3xl px-5 py-12 text-center text-sm font-semibold text-mute">
          {t("trusted")}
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

  const t = await getTranslations("landing.home");

  return {
    title: { absolute: t("meta.title") },
    description: t("meta.description"),
    alternates: { canonical: "/" },
  };
}

export default async function Page() {
  const slug = (await headers()).get("x-school-slug");

  if (slug) {
    return <SchoolLanding slug={slug} />;
  }

  return <HomePage />;
}
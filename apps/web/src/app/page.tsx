import type { Metadata } from "next";
import { headers } from "next/headers";
import { getTranslations } from "next-intl/server";
import { useState, useEffect } from "react";

import { Cta } from "@/components/landing/Cta";
import { useAuth } from "@/lib/auth";
import { settingsApi } from "@/lib/api";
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

async function HomePage() {
  const t = await getTranslations("landing.home")
  const { accessToken: token } = useAuth();
  const [maintenance, setMaintenance] = useState<boolean | null>(null);

  useEffect(() => {
    if (!token) return;
    settingsApi
      .listPlatform(token)
      .then((res: any) => {
        const items = Array.isArray(res) ? res : Array.isArray(res?.items) ? res.items : [];
        const val = items.find((s: any) => s.key === "maintenanceMode");
        setMaintenance(val ? val.value === "true" : null);
      })
      .catch(() => setMaintenance(null));
  }, [token]);

  if (maintenance === true) {
    return (
      <div
        className="fixed inset-0 z-[100] flex items-center justify-center p-4 sm:p-6 bg-black/60"
      >
        <div className="relative flex w-full max-w-2xl flex-col items-center gap-6 bg-white rounded-2xl p-8 shadow-2xl">
          <h2 className="text-2xl font-bold text-ink">{t("maintenanceModalTitle")}</h2>
          <p className="text-base text-mute">{t("maintenanceModalDescription")}</p>
          <p className="text-sm text-mute">{t("maintenanceHoldAPIs")}</p>
          <button
            type="button"
            onClick={() => setMaintenance(false)}
            className="mt-4 rounded-lg border border-line px-4 py-2 text-sm font-semibold text-ink"
          >
            {t("close")}
          </button>
        </div>
      </div>
    );
  }

  const structuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": "https://lernialms.com/#organization",
        name: "LerniaLMS",
        url: "https://lernialms.com",
        logo: "https://lernialms.com/logo512.png",
      },
      {
        "@type": "WebSite",
        "@id": "https://lernialms.com/#website",
        name: "LerniaLMS",
        url: "https://lernialms.com",
        inLanguage: ["id", "en"],
        publisher: { "@id": "https://lernialms.com/#organization" },
      },
      {
        "@type": "SoftwareApplication",
        name: "LerniaLMS",
        url: "https://lernialms.com",
        applicationCategory: "EducationalApplication",
        operatingSystem: "Web",
        description: t("meta.description"),
        offers: { "@type": "Offer", price: "0", priceCurrency: "IDR" },
        publisher: { "@id": "https://lernialms.com/#organization" },
      },
    ],
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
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
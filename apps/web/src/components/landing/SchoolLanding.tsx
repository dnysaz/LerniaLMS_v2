import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";
import { SchoolLandingView, type PublicSchoolProfile } from "./SchoolLandingView";

export { SchoolLandingView };
export type { PublicSchoolProfile };

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1"
).replace(/\/$/, "");

async function fetchSchool(slug: string): Promise<PublicSchoolProfile | null> {
  try {
    const res = await fetch(`${API_URL}/public/schools/${encodeURIComponent(slug)}`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!res.ok) {
      return null;
    }
    return (await res.json()) as PublicSchoolProfile;
  } catch {
    return null;
  }
}

export async function SchoolLanding({ slug }: { slug: string }) {
  const school = await fetchSchool(slug);

  if (!school) {
    const t = await getTranslations("landing.school");

    return (
      <main className="band b-hero grid min-h-dvh place-items-center px-6 text-center">
        <div className="panel mx-auto max-w-md rounded-3xl p-10">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand text-onb">
            <Icon name="book" className="h-6 w-6" />
          </span>
          <h1 className="f mt-6 text-2xl font-bold">{t("notFound.title")}</h1>
          <p className="mt-2 text-sm text-mute">{t("notFound.description")}</p>
          <Link href="/" className="btn btn-o mt-6">
            {t("notFound.cta")}
          </Link>
        </div>
      </main>
    );
  }

  return <SchoolLandingView school={school} />;
}
import { redirect } from "next/navigation";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1"
).replace(/\/$/, "");

const BASE_DOMAIN = (
  process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com"
).replace(/^www\./, "");

/**
 * Stable sign-in redirect used in teacher/student account emails. The link
 * carries the immutable school id, so it resolves to the school's current
 * portal subdomain at click time and keeps working even if a superadmin
 * later changes the school slug.
 */
export default async function GoPage({
  params,
}: {
  params: Promise<{ id: string; role: string }>;
}) {
  const { id, role } = await params;

  if (role !== "teacher" && role !== "student") {
    redirect("/");
  }

  let slug: string | null = null;

  try {
    const res = await fetch(
      `${API_URL}/public/schools/by-id/${encodeURIComponent(id)}`,
      { cache: "no-store" },
    );
    if (res.ok) {
      const school = (await res.json()) as { slug?: string };
      slug = school.slug ? school.slug.trim().toLowerCase() : null;
    }
  } catch {
    slug = null;
  }

  if (!slug) {
    redirect("/");
  }

  redirect(`https://${slug}.${BASE_DOMAIN}/${role}/login`);
}

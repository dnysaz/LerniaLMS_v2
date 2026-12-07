import Link from "next/link";

import { Icon, type IconName } from "@/components/ui/Icon";
import { LandingEffects } from "./LandingEffects";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1"
).replace(/\/$/, "");

export type PublicSchoolProfile = {
  slug: string;
  name: string;
  title: string | null;
  description: string | null;
  logoUrl: string | null;
  heroBgUrl: string | null;
  themeColor: string | null;
  heroText: string | null;
  footerText: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
  address: string | null;
};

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
    return (
      <main className="band b-hero grid min-h-dvh place-items-center px-6 text-center">
        <div className="panel mx-auto max-w-md rounded-3xl p-10">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-brand text-onb">
            <Icon name="book" className="h-6 w-6" />
          </span>
          <h1 className="f mt-6 text-2xl font-bold">School not found</h1>
          <p className="mt-2 text-sm text-mute">
            The school portal you are looking for does not exist.
          </p>
          <Link href="/" className="btn btn-o mt-6">
            Go to LerniaLMS
          </Link>
        </div>
      </main>
    );
  }

  return <SchoolLandingView school={school} />;
}

export function SchoolLandingView({ school }: { school: PublicSchoolProfile }) {
  const themeStyle = school.themeColor
    ? ({ ["--brand" as string]: school.themeColor } as React.CSSProperties)
    : undefined;

  const features: { icon: IconName; title: string; text: string }[] = [
    {
      icon: "book",
      title: "Courses and materials",
      text: "Modules, lessons, videos, and document attachments, published when ready.",
    },
    {
      icon: "quiz",
      title: "Quizzes and assignments",
      text: "Five question types with multiple choice auto-graded instantly.",
    },
    {
      icon: "ok",
      title: "Attendance",
      text: "Record attendance per session or in bulk, then export to PDF and Excel.",
    },
    {
      icon: "award",
      title: "Progress and certificates",
      text: "Track progress per lesson and issue PDF certificates on completion.",
    },
  ];

  const mainBase = `https://${(process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com").toLowerCase()}`;
  const footerColumns = [
    {
      title: "School",
      links: [
        { label: "About", href: `${mainBase}/about` },
        { label: "Contact", href: `${mainBase}/contact` },
      ],
    },
    {
      title: "Legal",
      links: [
        { label: "Terms and conditions", href: `${mainBase}/terms` },
        { label: "Privacy policy", href: `${mainBase}/privacy` },
      ],
    },
    {
      title: "Resources",
      links: [
        { label: "Help center", href: `${mainBase}/help` },
        { label: "Status", href: `${mainBase}/status` },
      ],
    },
  ];

  return (
    <div style={themeStyle}>
      <LandingEffects />
      <header
        className="fixed left-1/2 z-50 flex h-16 w-[min(96%,1360px)] -translate-x-1/2 items-center justify-between rounded-full border border-line pl-6 pr-3 shadow backdrop-blur"
        style={{
          top: "calc(env(safe-area-inset-top, 0px) + 12px)",
          background: "color-mix(in srgb, var(--bg) 85%, transparent)",
        }}
      >
        <Link href="/" className="flex min-w-0 items-center gap-2 text-lg font-extrabold">
          {school.logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={school.logoUrl}
              alt={school.name}
              className="h-8 w-8 shrink-0 rounded-lg object-cover"
            />
          ) : (
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand text-onb">
              <Icon name="cap" className="h-4 w-4" />
            </span>
          )}
          <span className="truncate">{school.name}</span>
        </Link>
      </header>

      <main>
        <section className="band b-hero relative flex min-h-[92vh] items-center overflow-hidden">
          {school.heroBgUrl ? (
            <>
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-cover bg-center bg-fixed opacity-70"
                style={{ backgroundImage: `url(${school.heroBgUrl})` }}
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-black/45"
              />
            </>
          ) : null}
          <span
            aria-hidden="true"
            className="blob"
            data-speed={-0.08}
            style={{ width: 420, height: 420, background: "#FF7A1A", left: -120, top: 80 }}
          />
          <span
            aria-hidden="true"
            className="blob"
            data-speed={0.06}
            style={{ width: 480, height: 480, background: "var(--brand)", right: -140, top: 300 }}
          />

          <div className="wrap relative mx-auto w-[min(96%,1360px)] px-2 pb-16 pt-24 text-center sm:px-4 sm:pt-28">
            {school.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={school.logoUrl}
                alt={school.name}
                className="mx-auto h-20 w-20 rounded-3xl object-cover shadow-lg ring-1 ring-line"
              />
            ) : (
              <span className="mx-auto grid h-20 w-20 place-items-center rounded-3xl bg-brand text-onb shadow-lg">
                <Icon name="cap" className="h-10 w-10" />
              </span>
            )}

            <span
              className={`rv mt-8 inline-flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm font-semibold ${
                school.heroBgUrl
                  ? "border-white/30 bg-white/10 text-white"
                  : "border-line bg-surface text-mute"
              }`}
            >
              <i className="h-2 w-2 rounded-full bg-sun" />
              {school.name}
            </span>

            <h1
              className={`rv mx-auto mt-6 max-w-6xl text-[2.5rem] font-bold leading-[1.03] sm:text-7xl lg:text-[5.5rem] ${
                school.heroBgUrl ? "text-white" : ""
              }`}
            >
              {school.title ?? school.name}
            </h1>

            <p
              className={`rv mx-auto mt-6 max-w-xl text-lg ${
                school.heroBgUrl ? "text-white/90" : "text-mute"
              }`}
            >
              {school.description ??
                school.heroText ??
                "Welcome to the learning portal. Sign in to continue to your classes, materials, and assignments."}
            </p>

            <div className="rv mt-9 flex flex-wrap justify-center gap-3">
              <Link href="/teacher/login" className="btn btn-p">
                Teacher login <Icon name="arrow" className="h-5 w-5" />
              </Link>
              <Link href="/student/login" className="btn btn-o">
                Student login
              </Link>
            </div>
          </div>
        </section>

        <section className="band b-features">
          <div className="wrap mx-auto w-[min(96%,1360px)] px-2 py-16 sm:px-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Link
                href="/teacher/login"
                className="tile rv group flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <span className="ico">
                    <Icon name="cap" />
                  </span>
                  <div>
                    <h3 className="text-xl font-bold">For teachers</h3>
                    <p className="mt-1 text-mute">
                      Manage courses, quizzes, attendance, and grading.
                    </p>
                  </div>
                </div>
                <Icon
                  name="arrow"
                  className="h-5 w-5 shrink-0 text-brand transition-transform group-hover:translate-x-1"
                />
              </Link>

              <Link
                href="/student/login"
                className="tile rv group flex items-center justify-between gap-4"
              >
                <div className="flex items-center gap-4">
                  <span className="ico">
                    <Icon name="book" />
                  </span>
                  <div>
                    <h3 className="text-xl font-bold">For students</h3>
                    <p className="mt-1 text-mute">
                      Join classes, learn, and submit your work.
                    </p>
                  </div>
                </div>
                <Icon
                  name="arrow"
                  className="h-5 w-5 shrink-0 text-brand transition-transform group-hover:translate-x-1"
                />
              </Link>
            </div>

            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
              {features.map((feature) => (
                <div key={feature.title} className="tile rv">
                  <span className="ico">
                    <Icon name={feature.icon} />
                  </span>
                  <h3 className="mt-4 text-lg font-bold">{feature.title}</h3>
                  <p className="mt-1 text-sm text-mute">{feature.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="relative mt-10 bg-[#0b1020] text-slate-200">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand to-transparent" />
        <div className="mx-auto w-[min(96%,1360px)] px-2 py-14 sm:px-4">
          <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-6">
            <div className="lg:col-span-2">
              <Link href="/" className="f flex items-center gap-2 text-xl font-extrabold text-white">
                {school.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={school.logoUrl}
                    alt={school.name}
                    className="h-9 w-9 rounded-xl object-cover"
                  />
                ) : (
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand text-onb">
                    <Icon name="cap" className="h-5 w-5" />
                  </span>
                )}
                {school.name}
              </Link>
              <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
                {school.footerText ??
                  "A learning management system powered by LerniaLMS."}
              </p>

              {school.contactEmail || school.contactPhone || school.address ? (
                <div className="mt-6 space-y-1 text-sm text-slate-400">
                  {school.address ? <p>{school.address}</p> : null}
                  {school.contactPhone ? <p>{school.contactPhone}</p> : null}
                  {school.contactEmail ? (
                    <p>
                      <a
                        href={`mailto:${school.contactEmail}`}
                        className="font-semibold text-brand hover:underline"
                      >
                        {school.contactEmail}
                      </a>
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            {footerColumns.map((col) => (
              <div key={col.title}>
                <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400">
                  {col.title}
                </p>
                <ul className="mt-4 space-y-2.5 text-sm">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <a
                        href={link.href}
                        className="text-slate-300 transition-colors hover:text-white"
                      >
                        {link.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-white/10 pt-6 text-xs text-slate-500 sm:flex-row">
            <p>
              © {new Date().getFullYear()} {school.name}. Powered by LerniaLMS.
            </p>
            <div className="flex flex-wrap gap-4 font-semibold">
              <a href={`${mainBase}/terms`} className="hover:text-slate-300">
                Terms
              </a>
              <a href={`${mainBase}/privacy`} className="hover:text-slate-300">
                Privacy
              </a>
              <a href={`mailto:hello@lernialms.com`} className="hover:text-slate-300">
                Support
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
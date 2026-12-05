import Link from "next/link";

import { Icon } from "@/components/ui/Icon";

const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000/v1"
).replace(/\/$/, "");

type PublicSchoolProfile = {
  slug: string;
  name: string;
  title: string | null;
  description: string | null;
  logoUrl: string | null;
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

  const themeStyle = school.themeColor
    ? ({ ["--brand" as string]: school.themeColor } as React.CSSProperties)
    : undefined;

  return (
    <div style={themeStyle}>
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
        <span className="hidden text-xs font-semibold text-mute sm:block">
          Powered by LerniaLMS
        </span>
      </header>

      <main>
        <section className="band b-hero">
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

          <div className="wrap mx-auto max-w-[1600px] px-6 pb-16 pt-36 text-center sm:pt-44 lg:px-14">
            {school.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={school.logoUrl}
                alt={school.name}
                className="mx-auto h-20 w-20 rounded-2xl object-cover shadow"
              />
            ) : null}

            <h1 className="rv mx-auto mt-8 max-w-4xl text-[2.25rem] font-bold leading-[1.05] sm:text-6xl lg:text-7xl">
              {school.title ?? school.name}
            </h1>

            <p className="rv mx-auto mt-6 max-w-xl text-lg text-mute">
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
      </main>

      <footer className="relative mt-10 bg-[#0b1020] text-slate-200">
        <div className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-brand to-transparent" />
        <div className="mx-auto max-w-7xl px-6 py-12 text-center lg:px-14">
          <p className="text-sm font-bold text-white">{school.name}</p>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-400">
            {school.footerText ??
              "A learning management system powered by LerniaLMS."}
          </p>
          {school.contactEmail || school.contactPhone || school.address ? (
            <div className="mt-4 space-y-1 text-sm text-slate-400">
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
          <p className="mt-8 text-xs text-slate-500">
            © {new Date().getFullYear()} {school.name}. Powered by LerniaLMS.
          </p>
        </div>
      </footer>
    </div>
  );
}
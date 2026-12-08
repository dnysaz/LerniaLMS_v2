import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";
import { railIcons } from "@/data/landing";

export async function Hero() {
  const t = await getTranslations("landing.hero");

  return (
    <section className="band b-hero">
      <span
        aria-hidden="true"
        className="blob"
        data-speed={-0.08}
        style={{
          width: 420,
          height: 420,
          background: "#FF7A1A",
          left: -120,
          top: 80,
        }}
      />
      <span
        aria-hidden="true"
        className="blob"
        data-speed={0.06}
        style={{
          width: 480,
          height: 480,
          background: "var(--brand)",
          right: -140,
          top: 300,
        }}
      />

      <div className="wrap mx-auto max-w-[1600px] px-6 pb-10 pt-36 text-center sm:pt-44 lg:px-14">
        <span className="rv inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold text-mute">
          <i className="h-2 w-2 rounded-full bg-sun" />
          {t("badge")}
        </span>

        <h1 className="rv mx-auto mt-6 max-w-6xl text-[2.5rem] font-bold leading-[1.03] sm:text-7xl lg:text-[5.5rem]">
          {t("title")}
        </h1>

        <p className="rv mx-auto mt-6 max-w-xl text-lg text-mute">
          {t("subtitle")}
        </p>

        <div className="rv mt-9 flex flex-wrap justify-center gap-3">
          <Link href="/register" className="btn btn-p">
            {t("startFree")} <Icon name="arrow" className="h-5 w-5" />
          </Link>
          <Link href="/#features" className="btn btn-o">
            {t("viewFeatures")}
          </Link>
        </div>

        <div className="rv relative mt-20" aria-hidden="true" style={{ perspective: "1600px" }}>
          <div
            className="absolute -top-12 left-1/2 h-72 w-4/5 -translate-x-1/2 rounded-full opacity-40 blur-3xl"
            style={{ background: "var(--brand)" }}
          />

          <div className="panel relative mx-auto max-w-7xl overflow-hidden rounded-3xl text-left shadow-[0_60px_120px_-40px_rgba(37,72,245,.55)] transition-transform duration-700 ease-out hover:[transform:perspective(1600px)_rotateX(0deg)_rotateY(0deg)_rotateZ(0deg)_scale(1.02)] lg:-ml-4"
            style={{
              transform:
                "perspective(1600px) rotateX(10deg) rotateY(-12deg) rotateZ(1deg) scale(1.02)",
              transformOrigin: "center top",
            }}
          >
            <div className="flex items-center gap-3 border-b border-line px-4 py-3">
              <span className="flex gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-line" />
                <i className="h-2.5 w-2.5 rounded-full bg-line" />
                <i className="h-2.5 w-2.5 rounded-full bg-line" />
              </span>
              <span className="mx-auto rounded-full bg-alt px-4 py-1 text-xs text-mute">
                lernialms.com/teacher
              </span>
            </div>

            <div className="grid sm:grid-cols-[64px_1fr]">
              <div className="hidden flex-col items-center gap-3 border-r border-line py-5 sm:flex">
                {railIcons.map((icon, index) => (
                  <span
                    key={icon}
                    className={`grid h-9 w-9 place-items-center rounded-xl ${
                      index === 1 ? "bg-brand text-onb" : "text-mute"
                    }`}
                  >
                    <Icon name={icon} className="h-[18px] w-[18px]" />
                  </span>
                ))}
              </div>

              <div className="p-5 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm text-mute">{t("preview.dashboard")}</p>
                    <p className="f text-2xl font-bold">{t("preview.welcome")}</p>
                  </div>
                  <span className="rounded-full bg-alt px-3 py-1 text-xs font-bold">
                    {t("preview.productPreview")}
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-4">
                  {[
                    { label: t("preview.students"), value: "1,284", tone: "bg-brand/10 text-brand" },
                    { label: t("preview.teachers"), value: "142", tone: "bg-sun/10 text-sun" },
                    { label: t("preview.courses"), value: "34", tone: "bg-violet-500/10 text-violet-600" },
                    { label: t("preview.attendance"), value: "93%", tone: "bg-emerald-500/10 text-emerald-600" },
                  ].map((s) => (
                    <div key={s.label} className="rounded-2xl bg-alt p-4">
                      <p className="text-xs text-mute">{s.label}</p>
                      <p className={`f mt-1 text-2xl font-bold ${s.tone.split(" ")[1]}`}>
                        {s.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="mt-5 grid gap-4 md:grid-cols-[1.5fr_1fr]">
                  <div className="rounded-2xl border border-line p-4">
                    <p className="text-sm font-bold">{t("preview.enrollmentTrend")}</p>
                    <svg
                      viewBox="0 0 200 80"
                      className="mt-3 h-32 w-full"
                      preserveAspectRatio="none"
                    >
                      <defs>
                        <linearGradient id="lineGrad" x1="0" x2="0" y1="0" y2="1">
                          <stop offset="0%" stopColor="var(--brand)" stopOpacity="0.35" />
                          <stop offset="100%" stopColor="var(--brand)" stopOpacity="0" />
                        </linearGradient>
                      </defs>
                      <path
                        d="M0,60 L25,50 L50,55 L75,35 L100,42 L125,28 L150,32 L175,18 L200,22 L200,80 L0,80 Z"
                        fill="url(#lineGrad)"
                      />
                      <polyline
                        points="0,60 25,50 50,55 75,35 100,42 125,28 150,32 175,18 200,22"
                        fill="none"
                        stroke="var(--brand)"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {[
                        [0, 60],
                        [25, 50],
                        [50, 55],
                        [75, 35],
                        [100, 42],
                        [125, 28],
                        [150, 32],
                        [175, 18],
                        [200, 22],
                      ].map(([x, y], i) => (
                        <circle
                          key={i}
                          cx={x}
                          cy={y}
                          r="2.5"
                          fill="var(--brand)"
                        />
                      ))}
                    </svg>
                  </div>

                  <div className="space-y-3">
                    <div className="rounded-2xl bg-alt p-4">
                      <p className="text-xs text-mute">{t("preview.classProgress")}</p>
                      <p className="f text-3xl font-bold">68%</p>
                      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line">
                        <div className="h-full w-[68%] rounded-full bg-brand" />
                      </div>
                    </div>

                    <div
                      className="rounded-2xl p-4 text-onb"
                      style={{ background: "var(--brand)" }}
                    >
                      <p className="text-xs opacity-80">{t("preview.quizzesInProgress")}</p>
                      <p className="f text-3xl font-bold">12:40</p>
                      <p className="text-xs opacity-80">{t("preview.studentsWorking", { count: 27 })}</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

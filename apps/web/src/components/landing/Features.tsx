import { getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";

export async function Features() {
  const t = await getTranslations("landing.features");

  return (
    <section id="features" className="band b-features">
      <span
        aria-hidden="true"
        className="blob"
        data-speed={-0.1}
        style={{
          width: 380,
          height: 380,
          background: "#2548F5",
          right: -100,
          top: "8%",
        }}
      />

      <div className="wrap mx-auto max-w-[1600px] px-6 py-16 lg:px-14">
        <h2 className="rv max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
          {t("title")}
        </h2>

        <div className="mt-12 grid gap-4 md:grid-cols-12">
          <div className="tile rv md:col-span-7">
            <span className="ico">
              <Icon name="quiz" />
            </span>
            <h3 className="mt-4 text-2xl font-bold">{t("quizzes.title")}</h3>
            <p className="mt-1 max-w-md text-mute">{t("quizzes.description")}</p>

            <p className="mt-4 text-sm text-mute">{t("quizzes.extra")}</p>
          </div>

          <div
            className="tile rv text-onb md:col-span-5"
            style={{ background: "var(--brand)" }}
          >
            <span className="ico">
              <Icon name="ok" />
            </span>
            <h3 className="mt-4 text-2xl font-bold">{t("attendance.title")}</h3>
            <p className="mt-1 opacity-85">{t("attendance.description")}</p>
          </div>

          <div className="tile rv md:col-span-4">
            <span className="ico">
              <Icon name="book" />
            </span>
            <h3 className="mt-4 text-xl font-bold">{t("courses.title")}</h3>
            <p className="mt-1 text-mute">{t("courses.description")}</p>
          </div>

          <div className="tile rv md:col-span-4">
            <span className="ico">
              <Icon name="mega" />
            </span>
            <h3 className="mt-4 text-xl font-bold">{t("announcements.title")}</h3>
            <p className="mt-1 text-mute">{t("announcements.description")}</p>
            <div
              className="panel mt-4 flex items-start gap-3 p-3 text-sm"
              aria-hidden="true"
            >
              <i className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-sun" />
              <span className="font-semibold">{t("announcements.example")}</span>
            </div>
          </div>

          <div className="tile rv md:col-span-4">
            <span className="ico">
              <Icon name="award" />
            </span>
            <h3 className="mt-4 text-xl font-bold">{t("progress.title")}</h3>
            <p className="mt-1 text-mute">{t("progress.description")}</p>
          </div>

          <div className="tile rv grid gap-6 md:col-span-12 md:grid-cols-2">
            <div className="flex gap-4">
              <span className="ico">
                <Icon name="upload" />
              </span>
              <div>
                <h3 className="font-bold">{t("bulk.title")}</h3>
                <p className="mt-1 text-sm text-mute">{t("bulk.description")}</p>
              </div>
            </div>

            <div className="flex gap-4">
              <span className="ico">
                <Icon name="shield" />
              </span>
              <div>
                <h3 className="font-bold">{t("access.title")}</h3>
                <p className="mt-1 text-sm text-mute">{t("access.description")}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

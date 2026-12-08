import { faqs } from "@/data/landing";
import { getTranslations } from "next-intl/server";

export async function Faq() {
  const t = await getTranslations("landing.faq");

  return (
    <section id="faq" className="band b-faq">
      <span
        aria-hidden="true"
        className="blob"
        data-speed={0.08}
        style={{
          width: 340,
          height: 340,
          background: "#FF7A1A",
          left: -90,
          top: "10%",
        }}
      />

      <div className="wrap mx-auto max-w-5xl px-6 py-16">
        <h2 className="rv text-center text-3xl font-bold sm:text-5xl">
          {t("title")}
        </h2>

        <div className="mt-10 divide-y divide-line border-y border-line">
          {faqs.map((key) => (
            <details key={key} className="rv py-5">
              <summary className="flex items-center justify-between gap-4 text-lg font-bold">
                {t(`items.${key}.question`)}
                <span className="pl text-2xl text-brand" aria-hidden="true">
                  +
                </span>
              </summary>
              <p className="mt-3 text-mute">{t(`items.${key}.answer`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

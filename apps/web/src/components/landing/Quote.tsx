import { getTranslations } from "next-intl/server";

export async function Quote() {
  const t = await getTranslations("landing.quote");

  return (
    <section className="band b-quote">
      <div className="wrap mx-auto max-w-5xl px-6 py-20 text-center">
        <blockquote className="f rv text-2xl font-semibold leading-snug sm:text-4xl">
          {t("text")}
        </blockquote>
        <p className="rv mt-6 font-semibold opacity-75">
          {t("author")}
        </p>
      </div>
    </section>
  );
}
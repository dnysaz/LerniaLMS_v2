import { getTranslations } from "next-intl/server";

import { Footer } from "./Footer";
import { Header } from "./Header";
import { LandingEffects } from "./LandingEffects";

type LegalSection = { title: string } & Record<string, string>;

/**
 * Renders a legal document (terms, privacy) from its translated `sections`
 * object, so both languages share one layout.
 */
export async function LegalDocument({ namespace }: { namespace: string }) {
  const t = await getTranslations(namespace);
  const sections = t.raw("sections") as Record<string, LegalSection>;

  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-4xl font-bold">{t("title")}</h1>
        <p className="mt-4 text-mute">{t("updated")}</p>

        <div className="mt-10 space-y-10">
          {Object.entries(sections).map(([key, section]) => (
            <section key={key}>
              <h2 className="text-xl font-bold text-ink">{section.title}</h2>
              <div className="mt-3 space-y-3 leading-relaxed text-mute">
                {Object.entries(section)
                  .filter(([field]) => field !== "title")
                  .map(([field, paragraph]) => (
                    <p key={field}>{paragraph}</p>
                  ))}
              </div>
            </section>
          ))}
        </div>
      </main>
      <Footer />
    </>
  );
}

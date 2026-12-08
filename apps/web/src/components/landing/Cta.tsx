import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";

export async function Cta() {
  const t = await getTranslations("landing.cta");

  return (
    <section className="band b-cta">
      <div className="wrap mx-auto max-w-[1600px] px-6 py-20 lg:px-14">
        <div
          className="rv rounded-[32px] px-6 py-16 text-center text-onb sm:py-20"
          style={{ background: "var(--brand)" }}
        >
          <h2 className="mx-auto max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
            {t("title")}
          </h2>
          <p className="mx-auto mt-4 max-w-md opacity-85">
            {t("subtitle")}
          </p>
          <Link href="/register" className="btn mt-8 bg-sun text-[#0D1220]">
            {t("button")} <Icon name="arrow" className="h-5 w-5" />
          </Link>
        </div>
      </div>
    </section>
  );
}
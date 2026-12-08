import Link from "next/link";
import { getTranslations } from "next-intl/server";

import { Icon } from "@/components/ui/Icon";

export default async function NotFound() {
  const t = await getTranslations("shell.notFound");

  return (
    <main className="band b-hero flex min-h-dvh items-center justify-center px-6">
      <div className="wrap max-w-md text-center">
        <span className="ico mx-auto">
          <Icon name="file" />
        </span>
        <p className="f mt-6 text-6xl font-extrabold">404</p>
        <h1 className="f mt-2 text-2xl font-bold">{t("title")}</h1>
        <p className="mt-3 text-mute">{t("body")}</p>
        <Link href="/" className="btn btn-p mt-6">
          {t("home")} <Icon name="arrow" className="h-5 w-5" />
        </Link>
      </div>
    </main>
  );
}

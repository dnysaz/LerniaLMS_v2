"use client";

import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { TextField } from "@/components/auth/Fields";
import { Header } from "@/components/landing/Header";
import { Footer } from "@/components/landing/Footer";
import { Icon } from "@/components/ui/Icon";
import { ApiError, customPricingApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export default function CustomPricingPage() {
  const t = useTranslations("landing.customPricingRequest");
  const { accessToken: token, ready, user } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (ready && !token) {
      router.replace("/login");
    }
  }, [ready, token, router]);

  const [form, setForm] = useState({
    institution: "",
    phone: "",
    students: "",
    teachers: "",
    cycle: "6",
    needs: "",
    proposedPrice: "",
  });

  useEffect(() => {
    if (!user?.schoolName) return;
    setForm((current) =>
      current.institution
        ? current
        : { ...current, institution: user.schoolName ?? "" },
    );
  }, [user?.schoolName]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    code: string;
    institution: string;
  } | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const students = Number(form.students);
    const teachers = Number(form.teachers);

    if (!form.institution.trim()) {
      setError(t("errors.institutionRequired"));
      return;
    }
    if (!Number.isFinite(students) || students < 1) {
      setError(t("errors.studentsMin"));
      return;
    }
    if (!Number.isFinite(teachers) || teachers < 1) {
      setError(t("errors.teachersMin"));
      return;
    }

    setSubmitting(true);
    try {
      const created = await customPricingApi.create(token, {
        institution: form.institution.trim(),
        phone: form.phone.trim() || undefined,
        students,
        teachers,
        cycle: form.cycle,
        needs: form.needs.trim() || undefined,
        proposedPrice: form.proposedPrice ? Number(form.proposedPrice) : undefined,
      });
      setResult({ code: created.code, institution: created.institution });
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught.message
          : t("errors.submitFailed"),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <Header />
      <main className="mx-auto max-w-3xl px-6 pb-24 pt-32 sm:pt-36">
        <span className="inline-flex items-center gap-2 rounded-full border border-line bg-surface px-4 py-1.5 text-sm font-semibold text-mute">
          <i className="h-2 w-2 rounded-full bg-sun" />
          {t("badge")}
        </span>
        <h1 className="mt-6 text-4xl font-bold leading-tight sm:text-5xl">
          {t("title")}
        </h1>
        <p className="mt-4 max-w-2xl text-mute">{t("subtitle")}</p>

        {result ? (
          <section className="panel mt-10 rounded-3xl p-7 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <Icon name="ok" className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-2xl font-bold">{t("success.title")}</h2>
            <p className="mt-2 text-sm text-mute">
              {t("success.bodyPrefix")}{" "}
              <strong>{result.institution}</strong> {t("success.bodySuffix")}
            </p>
            <p className="mt-6 text-xs font-bold uppercase tracking-wide text-mute">
              {t("success.codeLabel")}
            </p>
            <p className="f mt-2 text-5xl font-bold tracking-[0.3em]">
              {result.code}
            </p>
            <p className="mt-4 text-sm text-mute">
              {t("success.keepPrefix")} <strong>{t("success.keepStrong")}</strong>{" "}
              {t("success.keepSuffix")}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="btn btn-p">
                {t("success.register")}
              </Link>
              <Link href="/price" className="btn btn-o">
                {t("success.viewPlans")}
              </Link>
            </div>
          </section>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="panel mt-10 space-y-5 rounded-3xl p-7"
          >
            {error ? (
              <div
                role="alert"
                className="flex gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-medium text-red-600"
              >
                <span className="mt-0.5 h-4 w-4 shrink-0">
                  <Icon name="shield" className="h-4 w-4" />
                </span>
                {error}
              </div>
            ) : null}

            <div className="flex items-start gap-3 rounded-2xl border border-line bg-alt/50 p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand/10 text-brand">
                <Icon name="user" className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-mute">
                  {t("account.label")}
                </p>
                <p className="mt-0.5 truncate text-sm font-bold">
                  {user?.name ?? t("account.fallbackName")}
                </p>
                <p className="truncate text-xs text-mute">
                  {user?.email ?? ""}
                </p>
                <p className="mt-1 text-[11px] text-mute">
                  {t("account.locked")}
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="institution"
                label={t("fields.institution")}
                value={form.institution}
                onChange={(event) =>
                  setForm({ ...form, institution: event.target.value })
                }
                placeholder={t("fields.institutionPlaceholder")}
                autoComplete="organization"
                required
                minLength={2}
              />
              <TextField
                id="phone"
                label={t("fields.phone")}
                type="tel"
                value={form.phone}
                onChange={(event) =>
                  setForm({ ...form, phone: event.target.value })
                }
                placeholder="+62 812 3456 7890"
                autoComplete="tel"
              />
              <TextField
                id="students"
                label={t("fields.students")}
                type="number"
                inputMode="numeric"
                min={1}
                value={form.students}
                onChange={(event) =>
                  setForm({ ...form, students: event.target.value })
                }
                placeholder="150"
                required
              />
              <TextField
                id="teachers"
                label={t("fields.teachers")}
                type="number"
                inputMode="numeric"
                min={1}
                value={form.teachers}
                onChange={(event) =>
                  setForm({ ...form, teachers: event.target.value })
                }
                placeholder="15"
                required
              />
              <TextField
                id="proposedPrice"
                label={t("fields.proposedPrice")}
                type="number"
                inputMode="numeric"
                min={0}
                value={form.proposedPrice}
                onChange={(event) =>
                  setForm({ ...form, proposedPrice: event.target.value })
                }
                placeholder="5900"
                hint={t("fields.proposedPriceHint")}
              />
            </div>

            <div>
              <label htmlFor="cycle" className="mb-1.5 block text-sm font-bold">
                {t("fields.cycle")}
              </label>
              <select
                id="cycle"
                value={form.cycle}
                onChange={(event) =>
                  setForm({ ...form, cycle: event.target.value })
                }
                className="w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm text-ink outline-none transition-colors focus:border-brand"
              >
                <option value="1">{t("fields.cycleMonthly")}</option>
                <option value="3">{t("fields.cycleQuarterly")}</option>
                <option value="6">{t("fields.cycleSemiAnnual")}</option>
                <option value="12">{t("fields.cycleAnnual")}</option>
              </select>
              <p className="mt-1.5 text-xs text-mute">{t("fields.cycleHint")}</p>
            </div>

            <div>
              <label htmlFor="needs" className="mb-1.5 block text-sm font-bold">
                {t("fields.needs")}
              </label>
              <textarea
                id="needs"
                value={form.needs}
                onChange={(event) =>
                  setForm({ ...form, needs: event.target.value })
                }
                rows={4}
                placeholder={t("fields.needsPlaceholder")}
                className="w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm text-ink outline-none transition-colors placeholder:text-mute/70 focus:border-brand"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="btn btn-p w-full disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <span
                    aria-hidden="true"
                    className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent"
                  />
                  {t("submitting")}
                </>
              ) : (
                <>
                  {t("submit")} <Icon name="arrow" className="h-5 w-5" />
                </>
              )}
            </button>
          </form>
        )}
      </main>
      <Footer />
    </>
  );
}

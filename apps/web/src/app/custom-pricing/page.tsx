"use client";

import Link from "next/link";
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
      setError("Institution name is required.");
      return;
    }
    if (!Number.isFinite(students) || students < 1) {
      setError("Students must be at least 1.");
      return;
    }
    if (!Number.isFinite(teachers) || teachers < 1) {
      setError("Teachers must be at least 1.");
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
          : "Submission failed. Please try again.",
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
          Custom pricing
        </span>
        <h1 className="mt-6 text-4xl font-bold leading-tight sm:text-5xl">
          Tell us what your institution needs.
        </h1>
        <p className="mt-4 max-w-2xl text-mute">
          Send your requirements and we will prepare a custom package. After
          approval from our team, you will receive a 6-digit code that can be
          pasted in your admin dashboard to activate the custom plan.
        </p>

        {result ? (
          <section className="panel mt-10 rounded-3xl p-7 text-center">
            <span className="mx-auto grid h-12 w-12 place-items-center rounded-xl bg-emerald-500/10 text-emerald-600">
              <Icon name="ok" className="h-6 w-6" />
            </span>
            <h2 className="mt-4 text-2xl font-bold">Request submitted</h2>
            <p className="mt-2 text-sm text-mute">
              Your request for <strong>{result.institution}</strong> is waiting
              for approval.
            </p>
            <p className="mt-6 text-xs font-bold uppercase tracking-wide text-mute">
              Your 6-digit code
            </p>
            <p className="f mt-2 text-5xl font-bold tracking-[0.3em]">
              {result.code}
            </p>
            <p className="mt-4 text-sm text-mute">
              Keep this code safe. Paste it in your admin dashboard under{" "}
              <strong>Plans &amp; billing → Redeem custom pricing code</strong>{" "}
              after approval.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link href="/register" className="btn btn-p">
                Register school
              </Link>
              <Link href="/price" className="btn btn-o">
                View standard plans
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
                  Requesting account
                </p>
                <p className="mt-0.5 truncate text-sm font-bold">
                  {user?.name ?? "Signed-in admin"}
                </p>
                <p className="truncate text-xs text-mute">
                  {user?.email ?? ""}
                </p>
                <p className="mt-1 text-[11px] text-mute">
                  This request and its code are locked to this account.
                </p>
              </div>
            </div>

            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                id="institution"
                label="Institution name"
                value={form.institution}
                onChange={(event) =>
                  setForm({ ...form, institution: event.target.value })
                }
                placeholder="Springfield Academy"
                autoComplete="organization"
                required
                minLength={2}
              />
              <TextField
                id="phone"
                label="Phone (optional)"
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
                label="Students needed"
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
                label="Teachers needed"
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
                label="Proposed price per student (Rp)"
                type="number"
                inputMode="numeric"
                min={0}
                value={form.proposedPrice}
                onChange={(event) =>
                  setForm({ ...form, proposedPrice: event.target.value })
                }
                placeholder="5900"
                hint="Your proposed price per student per month. Sysadmin will review and may counter-offer."
              />
            </div>

            <div>
              <label htmlFor="cycle" className="mb-1.5 block text-sm font-bold">
                Billing cycle
              </label>
              <select
                id="cycle"
                value={form.cycle}
                onChange={(event) =>
                  setForm({ ...form, cycle: event.target.value })
                }
                className="w-full rounded-xl border border-line bg-bg px-4 py-3 text-sm text-ink outline-none transition-colors focus:border-brand"
              >
                <option value="1">Monthly (1 month)</option>
                <option value="3">Quarterly (3 months)</option>
                <option value="6">Semi-annual (6 months)</option>
                <option value="12">Annual (12 months)</option>
              </select>
              <p className="mt-1.5 text-xs text-mute">
                How often you want to be billed for the subscription.
              </p>
            </div>

            <div>
              <label htmlFor="needs" className="mb-1.5 block text-sm font-bold">
                What do you need? (optional)
              </label>
              <textarea
                id="needs"
                value={form.needs}
                onChange={(event) =>
                  setForm({ ...form, needs: event.target.value })
                }
                rows={4}
                placeholder="Describe your needs, for example: custom branding, more storage, or priority support."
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
                  Submitting…
                </>
              ) : (
                <>
                  Submit request <Icon name="arrow" className="h-5 w-5" />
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

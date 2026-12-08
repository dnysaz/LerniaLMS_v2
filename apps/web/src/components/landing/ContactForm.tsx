"use client";

import { useState, type FormEvent } from "react";
import { useTranslations } from "next-intl";

import { Icon } from "@/components/ui/Icon";
import { ApiError, contactApi } from "@/lib/api";

const subjects = [
  { value: "General Inquiry", key: "general" },
  { value: "Technical Support", key: "technical" },
  { value: "Sales & Pricing", key: "sales" },
  { value: "Partnership Opportunity", key: "partnership" },
  { value: "Feature Request/Feedback", key: "feedback" },
  { value: "Other", key: "other" },
];

type Status = "idle" | "sending" | "sent";

export function ContactForm() {
  const t = useTranslations("landing.contactForm");
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (status === "sending") return;

    const form = event.currentTarget;
    const data = new FormData(form);

    setError(null);
    setStatus("sending");

    try {
      await contactApi.send({
        name: String(data.get("name") ?? "").trim(),
        email: String(data.get("email") ?? "").trim(),
        institution: String(data.get("institution") ?? "").trim() || undefined,
        subject: String(data.get("subject") ?? "General Inquiry"),
        message: String(data.get("message") ?? "").trim(),
        website: String(data.get("website") ?? ""),
      });

      form.reset();
      setStatus("sent");
    } catch (err) {
      setStatus("idle");
      setError(
        err instanceof ApiError
          ? err.message
          : t("error"),
      );
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-8">
      <h2 className="text-2xl font-bold">{t("title")}</h2>

      {status === "sent" ? (
        <div className="mt-6 rounded-xl border border-green-500/20 bg-green-500/5 p-6">
          <div className="flex items-center gap-2 font-bold text-green-600">
            <Icon name="check-circle" className="h-5 w-5" />
            {t("sent.title")}
          </div>
          <p className="mt-2 text-sm text-mute">
            {t("sent.body")}{" "}
            <a
              href="mailto:hello@lernialms.com"
              className="font-semibold text-brand hover:underline"
            >
              hello@lernialms.com
            </a>
            .
          </p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setStatus("idle");
            }}
            className="mt-4 text-sm font-semibold text-brand hover:underline"
          >
            {t("writeAnother")}
          </button>
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="name" className="block text-sm font-semibold">
              {t("name")}
            </label>
            <input
              type="text"
              id="name"
              name="name"
              required
              minLength={2}
              maxLength={120}
              autoComplete="name"
              className="mt-2 w-full rounded-xl border border-line bg-alt px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label htmlFor="email" className="block text-sm font-semibold">
              {t("email")}
            </label>
            <input
              type="email"
              id="email"
              name="email"
              required
              maxLength={160}
              autoComplete="email"
              className="mt-2 w-full rounded-xl border border-line bg-alt px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label htmlFor="institution" className="block text-sm font-semibold">
              {t("institution")}
            </label>
            <input
              type="text"
              id="institution"
              name="institution"
              maxLength={160}
              autoComplete="organization"
              className="mt-2 w-full rounded-xl border border-line bg-alt px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <div>
            <label htmlFor="subject" className="block text-sm font-semibold">
              {t("subject")}
            </label>
            <select
              id="subject"
              name="subject"
              className="mt-2 w-full rounded-xl border border-line bg-alt px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            >
              {subjects.map((subject) => (
                <option key={subject.value} value={subject.value}>
                  {t(`subjects.${subject.key}`)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="message" className="block text-sm font-semibold">
              {t("message")}
            </label>
            <textarea
              id="message"
              name="message"
              required
              minLength={10}
              maxLength={5000}
              rows={6}
              className="mt-2 w-full rounded-xl border border-line bg-alt px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>

          {/* Honeypot: hidden from people, tempting to bots. */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="website">Website</label>
            <input
              type="text"
              id="website"
              name="website"
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          {error ? (
            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-4 text-sm text-red-600">
              {error}
            </div>
          ) : null}

          <button
            type="submit"
            disabled={status === "sending"}
            className="w-full rounded-xl bg-brand py-3 font-bold text-onb transition-colors hover:bg-brand/90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {status === "sending" ? t("sending") : t("send")}
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-xs text-mute">
        {t("responseNote")}
      </p>
    </section>
  );
}

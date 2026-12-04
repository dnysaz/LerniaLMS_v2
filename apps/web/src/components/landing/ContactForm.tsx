"use client";

import { useState, type FormEvent } from "react";

import { Icon } from "@/components/ui/Icon";
import { ApiError, contactApi } from "@/lib/api";

const subjects = [
  { value: "General Inquiry", label: "General Inquiry" },
  { value: "Technical Support", label: "Technical Support" },
  { value: "Sales & Pricing", label: "Sales & Pricing" },
  { value: "Partnership Opportunity", label: "Partnership Opportunity" },
  { value: "Feature Request/Feedback", label: "Feature Request/Feedback" },
  { value: "Other", label: "Other" },
];

type Status = "idle" | "sending" | "sent";

export function ContactForm() {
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
          : "We could not send your message. Please try again or email hello@lernialms.com directly.",
      );
    }
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-8">
      <h2 className="text-2xl font-bold">Send Us a Message</h2>

      {status === "sent" ? (
        <div className="mt-6 rounded-xl border border-green-500/20 bg-green-500/5 p-6">
          <div className="flex items-center gap-2 font-bold text-green-600">
            <Icon name="check-circle" className="h-5 w-5" />
            Message sent
          </div>
          <p className="mt-2 text-sm text-mute">
            Thanks for reaching out. We typically reply within one business day.
            If your matter is urgent, email us at{" "}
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
            Write another message
          </button>
        </div>
      ) : (
        <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
          <div>
            <label htmlFor="name" className="block text-sm font-semibold">
              Name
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
              Email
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
              School/Institution (optional)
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
              Subject
            </label>
            <select
              id="subject"
              name="subject"
              className="mt-2 w-full rounded-xl border border-line bg-alt px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            >
              {subjects.map((subject) => (
                <option key={subject.value} value={subject.value}>
                  {subject.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="message" className="block text-sm font-semibold">
              Message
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
            {status === "sending" ? "Sending..." : "Send Message"}
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-xs text-mute">
        We typically respond within 24 hours during business days
      </p>
    </section>
  );
}

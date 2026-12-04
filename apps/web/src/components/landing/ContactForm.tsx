"use client";

import { useState, type FormEvent } from "react";

import { Icon } from "@/components/ui/Icon";

const subjects = [
  { value: "General Inquiry", label: "General Inquiry" },
  { value: "Technical Support", label: "Technical Support" },
  { value: "Sales & Pricing", label: "Sales & Pricing" },
  { value: "Partnership Opportunity", label: "Partnership Opportunity" },
  { value: "Feature Request/Feedback", label: "Feature Request/Feedback" },
  { value: "Other", label: "Other" },
];

export function ContactForm() {
  const [sent, setSent] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") ?? "").trim();
    const email = String(data.get("email") ?? "").trim();
    const institution = String(data.get("institution") ?? "").trim();
    const subject = String(data.get("subject") ?? "General Inquiry");
    const message = String(data.get("message") ?? "").trim();

    const body = [
      `Name: ${name}`,
      `Email: ${email}`,
      institution ? `School/Institution: ${institution}` : null,
      "",
      message,
    ]
      .filter((line) => line !== null)
      .join("\n");

    window.location.href = `mailto:hello@lernialms.com?subject=${encodeURIComponent(
      `[${subject}] Contact from ${name}`,
    )}&body=${encodeURIComponent(body)}`;

    setSent(true);
  }

  return (
    <section className="rounded-2xl border border-line bg-surface p-8">
      <h2 className="text-2xl font-bold">Send Us a Message</h2>

      {sent ? (
        <div className="mt-6 rounded-xl border border-green-500/20 bg-green-500/5 p-6">
          <div className="flex items-center gap-2 font-bold text-green-600">
            <Icon name="check-circle" className="h-5 w-5" />
            Your email draft is ready
          </div>
          <p className="mt-2 text-sm text-mute">
            We opened your email client with the message pre-filled. If nothing
            happened, email us directly at{" "}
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
            onClick={() => setSent(false)}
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
              rows={6}
              className="mt-2 w-full rounded-xl border border-line bg-alt px-4 py-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-brand py-3 font-bold text-onb transition-colors hover:bg-brand/90"
          >
            Send Message
          </button>
        </form>
      )}

      <p className="mt-4 text-center text-xs text-mute">
        We typically respond within 24 hours during business days
      </p>
    </section>
  );
}

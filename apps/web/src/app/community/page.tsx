import type { Metadata } from "next";
import Link from "next/link";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { Icon } from "@/components/ui/Icon";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Community | LerniaLMS",
  description:
    "Join the LerniaLMS community to connect with educators, share feedback, and learn best practices.",
};

export default function CommunityPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-4xl px-6 py-32">
        <div className="text-center">
          <h1 className="f text-4xl font-bold md:text-5xl">LerniaLMS Community</h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-mute">
            Connect with educators, administrators, and builders who are shaping better learning experiences.
          </p>
        </div>

        <section className="mt-14 grid gap-6 md:grid-cols-3">
          {[
            { icon: "message-square" as const, title: "Discussions", desc: "Ask questions, share tips, and learn from other institutions using LerniaLMS." },
            { icon: "lightbulb" as const, title: "Feature Ideas", desc: "Suggest improvements and vote on features that matter to your workflow." },
            { icon: "book-open" as const, title: "Best Practices", desc: "Discover practical guides for courses, attendance, grading, and engagement." },
          ].map((c) => (
            <div key={c.title} className="rounded-2xl border border-line bg-surface p-6 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-brand/10 text-brand">
                <Icon name={c.icon} className="h-6 w-6" />
              </div>
              <h2 className="font-bold">{c.title}</h2>
              <p className="mt-2 text-sm text-mute">{c.desc}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 rounded-2xl border border-line bg-surface p-8">
          <h2 className="text-2xl font-bold">Community guidelines</h2>
          <ul className="mt-4 space-y-3 text-mute">
            {[
              "Be respectful and constructive - we're here to help each other.",
              "Share practical context when asking for help (role, goal, what you tried).",
              "Protect privacy - never share student personal data or credentials.",
              "Give feedback clearly and focus on the problem to solve.",
            ].map((g) => (
              <li key={g} className="flex items-start gap-3">
                <Icon name="check" className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
                <span>{g}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="mt-16 rounded-2xl bg-gradient-to-br from-brand/10 to-purple-500/10 p-8 text-center">
          <h2 className="text-2xl font-bold">Get involved</h2>
          <p className="mt-3 text-mute">Have feedback or want to connect? Reach out and help shape LerniaLMS.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-4">
            <Link href="/contact" className="rounded-xl bg-brand px-6 py-3 font-bold text-onb hover:bg-brand/90">Contact Us</Link>
            <Link href="/roadmap" className="rounded-xl border border-line bg-surface px-6 py-3 font-bold hover:bg-alt">See Roadmap</Link>
          </div>
        </section>
      </main>
      <Footer />
    </>
  );
}

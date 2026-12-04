import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Cookie Policy | LerniaLMS",
  description:
    "Learn how LerniaLMS uses cookies and similar technologies to provide, secure, and improve the service.",
};

export default function CookiePolicyPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-4xl font-bold">Cookie Policy</h1>
        <p className="mt-4 text-mute">Last updated: December 4, 2026</p>

        <div className="mt-10 space-y-8 text-mute leading-relaxed">
          <section>
            <h2 className="text-xl font-bold text-ink">What are cookies?</h2>
            <p className="mt-3">Cookies are small text files stored on your device when you visit a website. They help websites remember information about your visit, such as your login session and preferences.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">How we use cookies</h2>
            <p className="mt-3">LerniaLMS uses cookies and similar technologies for the following purposes:</p>
            <ul className="mt-3 list-disc space-y-2 pl-6">
              <li><strong className="text-ink">Essential cookies:</strong> Required for authentication, session management, security (CSRF protection), and core functionality. These cannot be disabled.</li>
              <li><strong className="text-ink">Preference cookies:</strong> Remember your settings such as theme or language preferences.</li>
              <li><strong className="text-ink">Analytics cookies:</strong> Help us understand how the platform is used so we can improve performance and user experience.</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">Third-party cookies</h2>
            <p className="mt-3">Some features may involve third-party services (e.g., embedded content, payment providers). These services may set their own cookies according to their policies.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">Managing cookies</h2>
            <p className="mt-3">You can control cookies through your browser settings. Disabling essential cookies may prevent you from signing in or using LerniaLMS properly.</p>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">Contact</h2>
            <p className="mt-3">For questions about this Cookie Policy, contact <a href="mailto:hello@lernialms.com" className="font-semibold text-brand hover:underline">hello@lernialms.com</a>.</p>
          </section>
        </div>
      </main>
      <Footer />
    </>
  );
}

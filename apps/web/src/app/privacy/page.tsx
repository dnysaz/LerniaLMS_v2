import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Privacy Policy | LerniaLMS",
  description:
    "How LerniaLMS collects, uses, shares, and protects personal data, and the rights available to users and institutions.",
};

const sections = [
  {
    title: "1. Overview",
    body: [
      "LerniaLMS respects your privacy. This Privacy Policy explains what personal data we collect, why we collect it, how we use and share it, and the choices available to you.",
      "This policy applies to our website, web application, and related services. Where an institution uses LerniaLMS to manage student and staff data, the institution is generally the data controller and LerniaLMS acts as a data processor. For account, billing, and website data that we determine ourselves, LerniaLMS acts as the data controller.",
    ],
  },
  {
    title: "2. Data we collect",
    body: [
      "We collect the following categories of information:",
      "• Account data: name, email address, role, institution, and authentication details.",
      "• Profile data: optional profile information such as phone number, photo, class, or student identifiers provided by your institution.",
      "• Educational data: courses, enrollments, lessons, assignments, quiz responses, grades, attendance records, certificates, and progress information.",
      "• Communication data: announcements, messages, feedback, and support requests you send to us.",
      "• Technical data: IP address, browser type, device information, approximate location derived from IP, and usage events needed to operate and secure the Service.",
      "• Billing data: plan, subscription status, invoice history, and limited payment details processed by our payment providers. We do not store full card numbers.",
    ],
  },
  {
    title: "3. How we use personal data",
    body: [
      "We use personal data to provide and operate the Service, including creating accounts, authenticating users, delivering courses, recording attendance, calculating grades, issuing certificates, and displaying relevant information to the right roles.",
      "We also use data to maintain security, detect fraud and abuse, enforce rate limits, troubleshoot issues, provide support, send service-related notifications, and improve the product.",
      "Where permitted and with appropriate controls, we may use aggregated or de-identified information to understand usage trends and improve LerniaLMS. We do not sell personal data.",
    ],
  },
  {
    title: "4. Legal bases",
    body: [
      "Where the GDPR or similar laws apply, we rely on the following legal bases: performance of a contract (providing the Service), legitimate interests (security, product improvement, and essential operations), consent (where required, such as certain communications or optional features), and legal obligations (for example, tax and accounting requirements).",
      "Institutions are responsible for identifying the legal basis for the educational data they process through the Service.",
    ],
  },
  {
    title: "5. Cookies and similar technologies",
    body: [
      "We use essential cookies to keep users signed in, protect against cross-site request forgery, and maintain security. We may also use preference cookies to remember settings such as theme or language.",
      "Where analytics cookies are used, they help us understand how the Service is used so we can improve performance and usability. You can manage cookies through your browser settings, but disabling essential cookies may prevent you from signing in.",
      "For more detail, see our Cookie Policy.",
    ],
  },
  {
    title: "6. How we share data",
    body: [
      "We share personal data only as needed to operate the Service and as described in this policy:",
      "• With your institution and authorized staff, according to the roles and permissions configured in your workspace.",
      "• With service providers that help us host infrastructure, deliver email, process payments, store files, monitor reliability, and secure the platform. These providers are bound by contractual confidentiality and data protection obligations.",
      "• With authorities when required by law, legal process, or to protect the rights, safety, and security of users, institutions, or LerniaLMS.",
      "• In connection with a merger, acquisition, financing, or sale of assets, subject to appropriate confidentiality protections.",
      "We do not sell personal data or share it with advertisers for their own marketing.",
    ],
  },
  {
    title: "7. Data retention",
    body: [
      "We retain personal data for as long as needed to provide the Service, comply with legal obligations, resolve disputes, and enforce agreements. Retention periods vary depending on the type of data and the requirements of the institution.",
      "When an institution terminates its workspace, we delete or de-identify its data within a reasonable period, subject to backup retention cycles and legal obligations. Institutions can request export or deletion of their data as described in their agreement and applicable law.",
    ],
  },
  {
    title: "8. Security",
    body: [
      "We use administrative, technical, and organizational safeguards designed to protect personal data, including encryption in transit, password hashing, role-based access control, rate limiting, CSRF protection, security headers, account lockout protections, and audit logging for sensitive actions.",
      "No system is completely secure. If you discover a vulnerability or suspect a security incident, please contact security@lernialms.com responsibly.",
    ],
  },
  {
    title: "9. Children and student data",
    body: [
      "LerniaLMS is designed for educational institutions and is not intended for independent use by young children. Student accounts are typically created and managed by schools or institutions.",
      "Institutions are responsible for obtaining any required parental or guardian consent and for configuring the Service in a way that complies with applicable student privacy laws. We process student data according to the institution's instructions and our agreement with the institution.",
    ],
  },
  {
    title: "10. Your rights",
    body: [
      "Depending on your location, you may have the right to access, correct, delete, restrict, or object to the processing of your personal data, and to request a portable copy of the data you provided.",
      "If your data is managed by an institution, please contact that institution first, as it is generally responsible for handling your request. We will assist institutions as required by law.",
      "To exercise your rights directly with LerniaLMS, contact privacy@lernialms.com. We may need to verify your identity before fulfilling a request and will respond within the time required by applicable law.",
    ],
  },
  {
    title: "11. International transfers",
    body: [
      "LerniaLMS may process and store data in countries other than your own. Where we transfer personal data across borders, we use appropriate safeguards required by applicable law, such as standard contractual clauses or equivalent mechanisms.",
    ],
  },
  {
    title: "12. Changes to this policy",
    body: [
      "We may update this Privacy Policy from time to time to reflect changes in our practices, technology, or legal requirements. If we make material changes, we will provide reasonable notice through the Service or by email. The \"Last updated\" date at the top of this page indicates when the policy was last revised.",
    ],
  },
  {
    title: "13. Contact",
    body: [
      "For privacy questions or requests, contact privacy@lernialms.com. For general questions, contact hello@lernialms.com. For security reports, contact security@lernialms.com.",
    ],
  },
];

export default function PrivacyPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-4xl font-bold">Privacy Policy</h1>
        <p className="mt-4 text-mute">Last updated: December 2026</p>

        <div className="mt-10 space-y-10">
          {sections.map((section) => (
            <section key={section.title}>
              <h2 className="text-xl font-bold text-ink">{section.title}</h2>
              <div className="mt-3 space-y-3 leading-relaxed text-mute">
                {section.body.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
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

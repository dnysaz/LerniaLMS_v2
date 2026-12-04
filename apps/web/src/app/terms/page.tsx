import type { Metadata } from "next";

import { Footer } from "@/components/landing/Footer";
import { Header } from "@/components/landing/Header";
import { LandingEffects } from "@/components/landing/LandingEffects";

export const metadata: Metadata = {
  title: "Terms and Conditions | LerniaLMS",
  description:
    "The terms that govern the use of LerniaLMS, including accounts, acceptable use, billing, content ownership, and support.",
};

const sections = [
  {
    title: "1. Acceptance of these terms",
    body: [
      "These Terms and Conditions (the \"Terms\") govern your access to and use of LerniaLMS, including our website, web application, and related services (collectively, the \"Service\"). By creating an account, accessing, or using the Service, you agree to be bound by these Terms.",
      "If you are using the Service on behalf of a school, university, training institute, or other organization, you represent that you have authority to bind that organization, and \"you\" refers to both you and the organization.",
      "If you do not agree to these Terms, do not access or use the Service.",
    ],
  },
  {
    title: "2. The Service",
    body: [
      "LerniaLMS is a general-purpose learning management system that helps institutions deliver courses, materials, assignments, quizzes, grades, attendance, announcements, and progress tracking in one workspace.",
      "We may update, improve, or modify features from time to time. We aim to avoid material reductions in functionality during an active paid subscription, but we do not guarantee that every feature will remain available indefinitely.",
    ],
  },
  {
    title: "3. Accounts and eligibility",
    body: [
      "You must provide accurate account information and keep it up to date. You are responsible for maintaining the confidentiality of your login credentials and for all activity that occurs under your account.",
      "Institution administrators are responsible for creating, managing, and removing user accounts within their workspace, and for ensuring that users have the appropriate role and permissions.",
      "You must be old enough to consent to the processing of your personal data in your jurisdiction, or have consent from a parent, guardian, or institution as required by applicable law.",
      "Notify us promptly at security@lernialms.com if you suspect unauthorized access to your account or any security incident affecting your institution.",
    ],
  },
  {
    title: "4. Acceptable use",
    body: [
      "You agree not to misuse the Service. In particular, you must not:",
      "• attempt to access data, accounts, or systems that do not belong to you;",
      "• upload or distribute malware, unlawful content, or content that infringes the rights of others;",
      "• interfere with the operation, security, or integrity of the Service, including through excessive automated requests or circumvention of rate limits;",
      "• impersonate another person or misrepresent your affiliation with an institution;",
      "• use the Service to send spam, harass others, or violate applicable education, privacy, or data protection laws.",
      "We may suspend or terminate accounts that violate these rules, and we may report unlawful activity to the appropriate authorities.",
    ],
  },
  {
    title: "5. Institution responsibilities and student data",
    body: [
      "Institutions are responsible for the content and data they submit to the Service, including student records, grades, attendance, and learning materials. Institutions must have the necessary rights, consents, and legal basis to process that data.",
      "Where an institution uses the Service to process student personal data, the institution acts as the data controller and LerniaLMS acts as a data processor, except where we determine the purposes and means of processing as a controller (for example, account and billing data).",
      "Institutions must configure roles and permissions appropriately and must not use the Service to collect more personal data than is necessary for their educational purposes.",
    ],
  },
  {
    title: "6. Courses, content, and intellectual property",
    body: [
      "You retain ownership of the content you create or upload to the Service, including course materials, assignments, and feedback. You grant LerniaLMS a limited, non-exclusive license to host, store, process, and display that content solely to provide and improve the Service.",
      "The Service itself, including its software, design, trademarks, and documentation, is owned by LerniaLMS or its licensors and is protected by intellectual property laws. These Terms do not grant you any right to use our branding without prior written permission.",
      "You are responsible for ensuring that content you upload does not infringe copyright, privacy, or other rights. We may remove content that we reasonably believe violates these Terms or applicable law.",
    ],
  },
  {
    title: "7. Billing, plans, and subscriptions",
    body: [
      "Paid plans are billed per active student per month unless otherwise agreed in writing. The applicable rate depends on the plan and the number of active students in your workspace. Current pricing is published on our Pricing page.",
      "The Free plan is available for the first 10 students and is subject to fair-use limits described on our Pricing page. We may change plan limits or pricing with reasonable notice.",
      "Subscriptions renew automatically at the end of each billing period unless cancelled before renewal. By subscribing, you authorize us and our payment providers to charge the applicable fees, taxes, and any agreed add-ons.",
      "Invoices are due according to the terms shown at checkout. Late or failed payments may result in suspension of paid features after reasonable notice.",
    ],
  },
  {
    title: "8. Cancellation, refunds, and plan changes",
    body: [
      "You may upgrade, downgrade, or cancel your subscription at any time from your administrator dashboard or by contacting us. Downgrades and cancellations take effect at the end of the current billing period unless otherwise stated.",
      "Except where required by law or expressly agreed in writing, fees already paid are non-refundable. If you cancel, you retain access to paid features until the end of the period you have already paid for.",
      "We may offer refunds or credits at our discretion, for example in cases of prolonged service failure or billing errors.",
    ],
  },
  {
    title: "9. Third-party services",
    body: [
      "The Service may integrate with or link to third-party products and services, such as payment providers, email delivery providers, video platforms, or embedded content. Your use of those services is governed by their own terms and privacy policies.",
      "We are not responsible for the availability, security, or content of third-party services, and we do not endorse them unless expressly stated.",
    ],
  },
  {
    title: "10. Availability, support, and changes",
    body: [
      "We work to keep the Service available and secure, but we do not guarantee uninterrupted or error-free operation. Scheduled maintenance, security updates, and events outside our reasonable control may affect availability.",
      "Support is provided through the channels listed on our Contact page. Response times may vary by plan and by the nature of the request.",
      "We may update these Terms from time to time. If we make material changes, we will provide reasonable notice through the Service or by email. Continued use of the Service after the effective date constitutes acceptance of the updated Terms.",
    ],
  },
  {
    title: "11. Disclaimers",
    body: [
      "To the maximum extent permitted by law, the Service is provided \"as is\" and \"as available\", without warranties of any kind, whether express or implied, including warranties of merchantability, fitness for a particular purpose, and non-infringement.",
      "LerniaLMS is an educational management tool. It does not provide legal, academic, or professional advice, and it does not replace the judgment of educators or administrators.",
    ],
  },
  {
    title: "12. Limitation of liability",
    body: [
      "To the maximum extent permitted by law, LerniaLMS and its team will not be liable for any indirect, incidental, special, consequential, or punitive damages, or for any loss of data, profits, revenue, or goodwill, arising out of or related to your use of the Service.",
      "Our total liability for any claim arising out of or relating to these Terms or the Service will not exceed the amount you paid to LerniaLMS for the Service in the twelve months preceding the event giving rise to the claim.",
      "Nothing in these Terms limits liability that cannot be limited under applicable law.",
    ],
  },
  {
    title: "13. Termination",
    body: [
      "You may stop using the Service and cancel your account at any time. We may suspend or terminate access if you materially breach these Terms, fail to pay applicable fees, or use the Service in a way that creates risk for other users or for LerniaLMS.",
      "Upon termination, your right to use the Service ends. We may retain or delete data in accordance with our Privacy Policy and applicable legal obligations. Institutions should export any data they need before terminating their account.",
    ],
  },
  {
    title: "14. Governing law and disputes",
    body: [
      "These Terms are governed by the laws applicable in the jurisdiction where LerniaLMS is established, without regard to conflict-of-law rules. Before filing a formal claim, you agree to contact us and attempt to resolve the dispute in good faith.",
      "If a dispute cannot be resolved informally, it will be subject to the exclusive jurisdiction of the competent courts in that jurisdiction, unless mandatory consumer protection laws provide otherwise.",
    ],
  },
  {
    title: "15. Contact",
    body: [
      "Questions about these Terms? Contact us at hello@lernialms.com or through our Contact page. For security matters, use security@lernialms.com.",
    ],
  },
];

export default function TermsPage() {
  return (
    <>
      <LandingEffects />
      <Header />
      <main className="mx-auto max-w-3xl px-6 py-32">
        <h1 className="f text-4xl font-bold">Terms and Conditions</h1>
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

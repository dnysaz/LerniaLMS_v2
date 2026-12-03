import type { Metadata, Viewport } from "next";
import { Manrope, Sora } from "next/font/google";

import "./globals.css";

import { AuthProvider } from "@/lib/auth";
import { ToastProvider } from "@/components/ui/Toast";

const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

const sora = Sora({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-sora",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://lernialms.com"),
  title: {
    default: "LerniaLMS – Neat online learning for every institution",
    template: "%s · LerniaLMS",
  },
  description:
    "Materials, assignments, grades, and attendance in one system easy for teachers, students, and admins to use.",
  applicationName: "LerniaLMS",
  keywords: [
    "LMS",
    "learning management system",
    "school",
    "university",
    "training institute",
    "online course",
    "attendance",
    "quiz",
  ],
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "LerniaLMS",
    title: "LerniaLMS – Neat online learning for every institution",
    description:
      "Materials, assignments, grades, and attendance in one system easy for teachers, students, and admins to use.",
  },
  tags: [
    {
      name: "viewport",
      content: "width=device-width, initial-scale=1, viewport-fit=cover, user-scalable=no",
    },
  ],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0D17" },
  ],
  colorScheme: "light dark",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning data-scroll-behavior="smooth">
      <body
        className={`${manrope.variable} ${sora.variable} bg-bg font-sans text-ink antialiased`}
        suppressHydrationWarning
      >
        <noscript>
          <style>{`.rv{opacity:1!important;transform:none!important}`}</style>
        </noscript>
        <AuthProvider>
          <ToastProvider>{children}</ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

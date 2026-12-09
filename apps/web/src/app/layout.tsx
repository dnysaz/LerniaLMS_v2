import type { Metadata, Viewport } from "next";
import { Manrope, Sora } from "next/font/google";
import { getLocale, getMessages } from "next-intl/server";

import "./globals.css";

import { I18nProvider } from "@/components/i18n/I18nProvider";
import { LocaleAccountSync } from "@/components/i18n/LocaleAccountSync";
import { AuthProvider } from "@/lib/auth";
import { PWA } from "@/components/ui/PWA";
import { ToastProvider } from "@/components/ui/Toast";
import { resolveLocale } from "@/i18n/config";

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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FFFFFF" },
    { media: "(prefers-color-scheme: dark)", color: "#0A0D17" },
  ],
  colorScheme: "light dark",
};

export const metadata: Metadata = {
  metadataBase: new URL("https://lernialms.com"),
  title: {
    default: "LerniaLMS – Pembelajaran daring yang rapi untuk setiap institusi",
    template: "%s · LerniaLMS",
  },
  description:
    "Materi, tugas, nilai, dan kehadiran dalam satu sistem yang mudah dipakai guru, siswa, dan admin.",
  keywords: [
    "LMS Indonesia",
    "sistem manajemen pembelajaran",
    "aplikasi sekolah",
    "e-learning sekolah",
    "LerniaLMS",
  ],
  applicationName: "LerniaLMS",
  authors: [{ name: "LerniaLMS", url: "https://lernialms.com" }],
  creator: "LerniaLMS",
  publisher: "LerniaLMS",
  openGraph: {
    type: "website",
    locale: "id_ID",
    siteName: "LerniaLMS",
    title: "LerniaLMS – Pembelajaran daring yang rapi untuk setiap institusi",
    description:
      "Materi, tugas, nilai, dan kehadiran dalam satu sistem yang mudah dipakai guru, siswa, dan admin.",
  },
  twitter: {
    card: "summary_large_image",
    title: "LerniaLMS – Pembelajaran daring yang rapi untuk setiap institusi",
    description:
      "Materi, tugas, nilai, dan kehadiran dalam satu sistem yang mudah dipakai guru, siswa, dan admin.",
  },
  robots: { index: true, follow: true },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "LerniaLMS",
  },
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon.ico", sizes: "48x48" },
    ],
    apple: "/apple-touch-icon.png",
  },
};

export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const locale = resolveLocale(await getLocale());
  const messages = await getMessages();

  return (
    <html
      lang={locale}
      suppressHydrationWarning
      data-scroll-behavior="smooth"
    >
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
      </head>
      <body
        className={`${manrope.variable} ${sora.variable} bg-bg font-sans text-ink antialiased`}
        suppressHydrationWarning
      >
        <AuthProvider>
          <I18nProvider initialLocale={locale} initialMessages={messages}>
            <ToastProvider>
              <LocaleAccountSync />
              {children}
              <PWA />
            </ToastProvider>
          </I18nProvider>
        </AuthProvider>
      </body>
    </html>
  );
}

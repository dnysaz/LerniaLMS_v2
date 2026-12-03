import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { VerifyEmailForm } from "@/components/auth/VerifyEmailForm";

export const metadata: Metadata = {
  title: "Confirm email",
  description: "Confirm the email address linked to your LerniaLMS account.",
};

export default function VerifyEmailPage() {
  return (
    <AuthLayout
      title="Confirm your email"
      description="We are checking the confirmation link from your email."
    >
      <Suspense
        fallback={<div className="h-32 animate-pulse rounded-2xl bg-alt" />}
      >
        <VerifyEmailForm />
      </Suspense>
    </AuthLayout>
  );
}

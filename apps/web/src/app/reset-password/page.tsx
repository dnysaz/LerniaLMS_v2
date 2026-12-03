import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = {
  title: "Choose a new password",
  description: "Set a new LerniaLMS password from your reset link.",
};

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      title="Choose a new password"
      description="Pick a strong password you have not used before. The reset link works once and expires in 60 minutes."
      footer={
        <p>
          Need help?{" "}
          <a
            href="mailto:hello@lernialms.com"
            className="font-bold text-brand hover:underline"
          >
            contact us
          </a>
          .
        </p>
      }
    >
      <Suspense
        fallback={<div className="h-64 animate-pulse rounded-2xl bg-alt" />}
      >
        <ResetPasswordForm />
      </Suspense>
    </AuthLayout>
  );
}

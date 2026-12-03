import type { Metadata } from "next";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { ForgotPasswordForm } from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = {
  title: "Forgot password",
  description:
    "Request a LerniaLMS password reset link by email and choose a new password.",
};

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      title="Reset your password"
      description="Enter the email on your LerniaLMS account and we will send a reset link."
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
      <ForgotPasswordForm />
    </AuthLayout>
  );
}

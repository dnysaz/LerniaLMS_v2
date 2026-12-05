import type { Metadata } from "next";
import { Suspense } from "react";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = {
  title: "Teacher sign in",
  description: "Sign in to your school's learning portal as a teacher.",
};

export default function TeacherLoginPage() {
  return (
    <AuthLayout
      title="Teacher sign in"
      description="Use the email and password from your school admin."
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
        fallback={<div className="h-80 animate-pulse rounded-2xl bg-alt" />}
      >
        <LoginForm mode="tenant" roleHint="TEACHER" />
      </Suspense>
    </AuthLayout>
  );
}
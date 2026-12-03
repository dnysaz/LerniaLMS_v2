import type { Metadata } from "next";

import { AuthLayout } from "@/components/auth/AuthLayout";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = {
  title: "Register school",
  description:
    "Create a school account on LerniaLMS and start free for the first 10 students.",
};

export default function RegisterPage() {
  return (
    <AuthLayout
      title="Register your school"
      description="Create the first admin account. Free for the first 10 students."
      footer={
        <p>
          By registering, you agree to use LerniaLMS for your school. School
          data can be changed anytime in the admin dashboard.
        </p>
      }
    >
      <RegisterForm />
    </AuthLayout>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import { useToast } from "@/components/ui/Toast";
import { authApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";

import { ActionButton, FormField, PasswordField } from "./PageKit";
import { SectionCard } from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";

const TEACHER_ROLE = "TEACHER" as const;

export function TeacherProfilePage() {
  const t = useTranslations("teacher.profile");
  const { user, accessToken: token, updateUser } = useAuth();
  const toast = useToast();
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [changing, setChanging] = useState(false);

  async function changePassword() {
    if (!token) return;
    if (passwords.newPassword.length < 10) {
      toast.error(t("minPassword"));
      return;
    }
    if (passwords.newPassword !== passwords.confirmPassword) {
      toast.error(t("mismatch"));
      return;
    }
    setChanging(true);
    try {
      await authApi.changePassword(token, {
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword,
        confirmPassword: passwords.confirmPassword,
      });
      setPasswords({ currentPassword: "", newPassword: "", confirmPassword: "" });
      if (user) updateUser({ ...user, mustChangePassword: false });
      toast.success(t("changed"));
    } catch (caught: any) {
      toast.error(caught?.message ?? t("failed"));
    } finally {
      setChanging(false);
    }
  }

  return (
    <RoleDashboardPage role={TEACHER_ROLE} title={t("title")} subtitle={t("subtitle")}>
      <SectionCard title={t("account")}>
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField label={t("name")} value={user?.name ?? "—"} readOnly />
          <FormField label={t("email")} value={user?.email ?? "—"} readOnly />
          <FormField label={t("school")} value={user?.schoolName ?? "—"} readOnly />
          <FormField label={t("teacherId")} value={user?.teacherCode ?? user?.id ?? "—"} readOnly />
        </div>
      </SectionCard>

      <SectionCard title={t("security")}>
        <div className="grid gap-4 sm:grid-cols-3">
          <PasswordField
            label={t("currentPassword")}
            value={passwords.currentPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, currentPassword: event.target.value })
            }
            autoComplete="current-password"
          />
          <PasswordField
            label={t("newPassword")}
            value={passwords.newPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, newPassword: event.target.value })
            }
            hint={t("atLeast10")}
            autoComplete="new-password"
          />
          <PasswordField
            label={t("confirmNewPassword")}
            value={passwords.confirmPassword}
            onChange={(event: any) =>
              setPasswords({ ...passwords, confirmPassword: event.target.value })
            }
            autoComplete="new-password"
          />
        </div>
        <div className="mt-4 flex justify-end">
          <ActionButton
            icon="shield"
            disabled={
              changing ||
              !passwords.currentPassword ||
              !passwords.newPassword ||
              !passwords.confirmPassword
            }
            onClick={() => void changePassword()}
          >
            {changing ? "Saving…" : t("changePassword")}
          </ActionButton>
        </div>
      </SectionCard>
    </RoleDashboardPage>
  );
}

"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { authApi, uploadsApi } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import {
  ImageCompressionError,
  compressImageToWebp,
  formatBytes,
} from "@/lib/image";

import { ActionButton, FormField, FormTextarea, PasswordField } from "./PageKit";
import { SectionCard } from "./Primitives";
import { RoleDashboardPage } from "./RoleDashboardPage";

const TEACHER_ROLE = "TEACHER" as const;

function profileFormFromUser(user: ReturnType<typeof useAuth>["user"]) {
  return {
    name: user?.name ?? "",
    phone: user?.phone ?? "",
    bio: user?.bio ?? "",
    avatarUrl: user?.avatarUrl ?? "",
  };
}

export function TeacherProfilePage() {
  const t = useTranslations("teacher.profile");
  const { user, accessToken: token, updateUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState(() => profileFormFromUser(user));
  const [saved, setSaved] = useState(() => profileFormFromUser(user));
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [imageInfo, setImageInfo] = useState<string | null>(null);
  const [passwords, setPasswords] = useState({
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });
  const [changing, setChanging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const next = profileFormFromUser(user);
    setForm(next);
    setSaved(next);
  }, [user?.id, user?.avatarUrl, user?.name]);

  const dirty = JSON.stringify(form) !== JSON.stringify(saved);

  function set<K extends keyof typeof form>(key: K, value: (typeof form)[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  async function handlePhoto(file: File | undefined) {
    if (!file || !token) return;
    setUploading(true);
    try {
      const compressed = await compressImageToWebp(file, { maxDimension: 512 });
      const uploaded = await uploadsApi.uploadImage(
        token,
        compressed.dataUrl,
        "avatar",
      );
      set("avatarUrl", uploaded.url);
      setImageInfo(
        `${compressed.width}×${compressed.height} · ${formatBytes(compressed.size)}`,
      );
      toast.success(t("photoUploadedSaveToApplyIt"));
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : t("thisImageCouldNotBeUploaded"),
      );
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function saveProfile() {
    if (!token) return;
    if (form.name.trim().length < 2) {
      toast.error(t("fullNameIsRequired"));
      return;
    }
    setSaving(true);
    try {
      const updated = await authApi.updateMe(token, {
        name: form.name.trim(),
        phone: form.phone.trim() || null,
        bio: form.bio.trim() || null,
        avatarUrl: form.avatarUrl || null,
      });
      updateUser(updated);
      const next = profileFormFromUser(updated);
      setForm(next);
      setSaved(next);
      toast.success(t("profileSaved"));
    } catch (caught: any) {
      toast.error(caught?.message ?? t("failedToSaveProfile"));
    } finally {
      setSaving(false);
    }
  }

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
    <RoleDashboardPage
      role={TEACHER_ROLE}
      title={t("title")}
      subtitle={t("subtitle")}
      actions={
        <>
          {dirty ? (
            <ActionButton
              variant="outline"
              icon="plus"
              disabled={saving}
              onClick={() => {
                setForm(saved);
                setImageInfo(null);
              }}
            >
              {t("cancel")}
            </ActionButton>
          ) : null}
          <ActionButton
            icon="check"
            disabled={saving || !dirty}
            onClick={() => void saveProfile()}
          >
            {saving ? t("saving") : t("saveChanges")}
          </ActionButton>
        </>
      }
    >
      <div className="grid gap-4 lg:grid-cols-3">
        <SectionCard title={t("profilePhoto")} className="lg:col-span-1">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="grid h-24 w-24 place-items-center overflow-hidden rounded-full border border-line bg-alt text-2xl font-bold text-mute">
              {form.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={form.avatarUrl}
                  alt={form.name || t("profilePhoto")}
                  className="h-full w-full object-cover"
                />
              ) : (
                (form.name || "G").trim().charAt(0).toUpperCase()
              )}
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={uploading}
                className="btn btn-o inline-flex px-3 py-2 text-xs disabled:opacity-60"
              >
                <Icon name="upload" className="h-3.5 w-3.5" />
                {uploading ? t("uploading") : t("uploadPhoto")}
              </button>
              {form.avatarUrl ? (
                <button
                  type="button"
                  onClick={() => set("avatarUrl", "")}
                  className="btn btn-o px-3 py-2 text-xs"
                >
                  {t("remove")}
                </button>
              ) : null}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(event) => void handlePhoto(event.target.files?.[0])}
            />
            <p className="text-[11px] text-mute">
              {imageInfo ?? t("pngJpgOrWebpUpTo")}
            </p>
          </div>
        </SectionCard>

        <SectionCard title={t("personalData")} className="lg:col-span-2">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField
              label={t("fullName")}
              value={form.name}
              onChange={(event: any) => set("name", event.target.value)}
            />
            <FormField
              label={t("teacherId")}
              value={user?.teacherCode ?? user?.id ?? "—"}
              readOnly
            />
            <FormField label={t("email")} value={user?.email ?? "—"} readOnly />
            <FormField label={t("school")} value={user?.schoolName ?? "—"} readOnly />
          </div>
          <div className="mt-4 grid gap-4">
            <FormField
              label={t("phoneNumber")}
              value={form.phone}
              onChange={(event: any) => set("phone", event.target.value)}
              placeholder="+62 812-3456-7890"
            />
            <FormTextarea
              label={t("bio")}
              rows={3}
              value={form.bio}
              onChange={(event: any) => set("bio", event.target.value)}
              placeholder={t("bioPlaceholder")}
            />
          </div>
        </SectionCard>
      </div>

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
            {changing ? t("saving") : t("changePassword")}
          </ActionButton>
        </div>
      </SectionCard>
    </RoleDashboardPage>
  );
}

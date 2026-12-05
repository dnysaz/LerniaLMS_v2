"use client";

import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth";
import { settingsApi, uploadsApi } from "@/lib/api";
import { compressImageToWebp, ImageCompressionError } from "@/lib/image";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { FormField, FormTextarea } from "./PageKit";
import { SectionCard } from "./Primitives";

const ADMIN_ROLE = "ADMIN" as const;

const BRANDING_KEYS = [
  "logoUrl",
  "themeColor",
  "heroText",
  "footerText",
  "email",
  "phone",
  "address",
] as const;

export function SchoolBrandingPage() {
  const { accessToken: token } = useAuth();
  const toast = useToast();
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [themeColor, setThemeColor] = useState("#2548f5");
  const [heroText, setHeroText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const logoInputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef({
    logoUrl: null as string | null,
    themeColor,
    heroText,
    footerText,
    email,
    phone,
    address,
  });

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    settingsApi.list(token).then((response: any) => {
      if (cancelled) return;
      const items: any[] = Array.isArray(response)
        ? response
        : (response?.items ?? []);
      const get = (key: string) => {
        const found = items.find((item) => item.key === key);
        return found ? String(found.value ?? "") : "";
      };
      const nextLogo = get("logoUrl") || null;
      const nextTheme = get("themeColor") || "#2548f5";
      const nextHero = get("heroText");
      const nextFooter = get("footerText");
      const nextEmail = get("email");
      const nextPhone = get("phone");
      const nextAddress = get("address");
      setLogoUrl(nextLogo);
      setLogoPreview(nextLogo);
      setThemeColor(nextTheme);
      setHeroText(nextHero);
      setFooterText(nextFooter);
      setEmail(nextEmail);
      setPhone(nextPhone);
      setAddress(nextAddress);
      savedRef.current = {
        logoUrl: nextLogo,
        themeColor: nextTheme,
        heroText: nextHero,
        footerText: nextFooter,
        email: nextEmail,
        phone: nextPhone,
        address: nextAddress,
      };
      setLoading(false);
    }).catch(() => {
      if (!cancelled) setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  async function handleLogo(file: File | undefined) {
    if (!file || !token) return;
    setUploading(true);
    try {
      const compressed = await compressImageToWebp(file, { maxDimension: 512 });
      const uploaded = await uploadsApi.uploadImage(token, compressed.dataUrl, "logo");
      setLogoPreview(compressed.dataUrl);
      setLogoUrl(uploaded.url);
      toast.success("Logo uploaded.");
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : "This image could not be processed. Please choose another file.",
      );
    } finally {
      setUploading(false);
      if (logoInputRef.current) logoInputRef.current.value = "";
    }
  }

  function resetBranding() {
    const snapshot = savedRef.current;
    setLogoUrl(snapshot.logoUrl);
    setLogoPreview(snapshot.logoUrl);
    setThemeColor(snapshot.themeColor);
    setHeroText(snapshot.heroText);
    setFooterText(snapshot.footerText);
    setEmail(snapshot.email);
    setPhone(snapshot.phone);
    setAddress(snapshot.address);
  }

  async function saveBranding() {
    if (!token) return;
    if (!/^#[0-9a-fA-F]{6}$/.test(themeColor)) {
      toast.error("Theme color must be a hex value like #2548f5.");
      return;
    }
    setSaving(true);
    try {
      const values: Record<(typeof BRANDING_KEYS)[number], string> = {
        logoUrl: logoUrl ?? "",
        themeColor,
        heroText: heroText.trim(),
        footerText: footerText.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
      };
      await Promise.all(
        BRANDING_KEYS.map((key) =>
          settingsApi.upsert(token, { key, value: values[key] }),
        ),
      );
      savedRef.current = {
        logoUrl,
        themeColor,
        heroText,
        footerText,
        email,
        phone,
        address,
      };
      toast.success("School portal updated.");
    } catch (e: any) {
      toast.error(e?.message ?? "Failed to save branding.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title="School portal"
      subtitle="Customize the login page your teachers and students see on your school subdomain."
    >
      <div className="grid gap-6">
        <SectionCard
          title="Branding"
          description="These details appear on your school subdomain landing and login pages."
        >
          <div className="grid gap-6">
            <div>
              <span className="mb-2.5 block text-sm font-medium">School logo</span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-alt text-brand">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={logoPreview} alt="School logo" className="h-full w-full object-cover" />
                  ) : (
                    <Icon name="cap" className="h-8 w-8" />
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(event) => void handleLogo(event.target.files?.[0])}
                  />
                  <button
                    type="button"
                    className="btn btn-o px-4 py-2.5 text-sm"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={uploading || loading}
                  >
                    <Icon name="upload" className="h-4 w-4" />
                    {uploading ? "Uploading…" : "Upload logo"}
                  </button>
                  {logoPreview ? (
                    <button
                      type="button"
                      className="btn btn-o px-4 py-2.5 text-sm"
                      onClick={() => {
                        setLogoUrl(null);
                        setLogoPreview(null);
                      }}
                      disabled={uploading}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 text-xs text-mute">
                PNG, JPG, WebP or GIF, up to 5 MB. Recommended square image.
              </p>
            </div>

            <FormField
              label="Theme color"
              value={themeColor}
              onChange={(event) => setThemeColor(event.target.value)}
              placeholder="#2548f5"
              hint="Hex color used for accents on your portal."
            />

            <FormTextarea
              label="Hero text"
              value={heroText}
              onChange={(event) => setHeroText(event.target.value)}
              placeholder="Welcome to the learning portal."
              rows={3}
              hint="Shown under the school name on the landing page."
            />

            <FormTextarea
              label="Footer text"
              value={footerText}
              onChange={(event) => setFooterText(event.target.value)}
              placeholder="A learning management system powered by LerniaLMS."
              rows={3}
            />

            <div className="border-t border-line pt-5">
              <p className="text-sm font-semibold">Contact information</p>
              <p className="mt-1 text-xs text-mute">
                Shown in the footer of your school portal.
              </p>
            </div>

            <FormField
              label="Contact email"
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="info@school.sch.id"
            />

            <FormField
              label="Contact phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              placeholder="+62 812-3456-7890"
            />

            <FormTextarea
              label="Address"
              value={address}
              onChange={(event) => setAddress(event.target.value)}
              placeholder="School address"
              rows={2}
            />

            <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <button
                type="button"
                className="btn btn-o px-4 py-2.5 text-sm"
                onClick={resetBranding}
                disabled={saving || loading}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-p px-4 py-2.5 text-sm"
                onClick={() => void saveBranding()}
                disabled={saving || uploading || loading}
              >
                {saving ? "Saving…" : "Save changes"}
              </button>
            </div>
          </div>
        </SectionCard>
      </div>
    </RoleDashboardPage>
  );
}
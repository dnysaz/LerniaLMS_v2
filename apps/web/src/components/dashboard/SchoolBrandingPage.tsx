"use client";

import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { FormModal } from "@/components/ui/FormModal";
import { useAuth } from "@/lib/auth";
import { settingsApi, schoolsApi, uploadsApi } from "@/lib/api";
import { compressImageToWebp, ImageCompressionError } from "@/lib/image";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { FormField, FormTextarea } from "./PageKit";
import { SectionCard } from "./Primitives";

const ADMIN_ROLE = "ADMIN" as const;

const BASE_DOMAIN = (
  process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com"
).toLowerCase();

const BRANDING_KEYS = [
  "title",
  "description",
  "logoUrl",
  "heroBgUrl",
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
  const [name, setName] = useState("");
  const [slug, setSlug] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [heroBgUrl, setHeroBgUrl] = useState<string | null>(null);
  const [themeColor, setThemeColor] = useState("#2548f5");
  const [heroText, setHeroText] = useState("");
  const [footerText, setFooterText] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const logoInputRef = useRef<HTMLInputElement>(null);
  const heroBgInputRef = useRef<HTMLInputElement>(null);
  const savedRef = useRef({
    name,
    slug,
    title,
    description,
    logoUrl: null as string | null,
    heroBgUrl: null as string | null,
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
    Promise.allSettled([schoolsApi.current(token), settingsApi.list(token)]).then(
      ([schoolResult, settingsResult]) => {
        if (cancelled) return;

        let nextName = "";
        let nextSlug = "";
        if (schoolResult.status === "fulfilled") {
          const school: any = schoolResult.value;
          nextName = String(school?.name ?? "");
          nextSlug = String(school?.slug ?? "");
          setName(nextName);
          setSlug(nextSlug);
        }

        const response: any =
          settingsResult.status === "fulfilled" ? settingsResult.value : [];
        const items: any[] = Array.isArray(response)
          ? response
          : (response?.items ?? []);
        const get = (key: string) => {
          const found = items.find((item) => item.key === key);
          return found ? String(found.value ?? "") : "";
        };
        const nextTitle = get("title");
        const nextDescription = get("description");
        const nextLogo = get("logoUrl") || null;
        const nextHeroBg = get("heroBgUrl") || null;
        const nextTheme = get("themeColor") || "#2548f5";
        const nextHero = get("heroText");
        const nextFooter = get("footerText");
        const nextEmail = get("email");
        const nextPhone = get("phone");
        const nextAddress = get("address");
        setTitle(nextTitle);
        setDescription(nextDescription);
        setLogoUrl(nextLogo);
        setLogoPreview(nextLogo);
        setHeroBgUrl(nextHeroBg);
        setThemeColor(nextTheme);
        setHeroText(nextHero);
        setFooterText(nextFooter);
        setEmail(nextEmail);
        setPhone(nextPhone);
        setAddress(nextAddress);
        savedRef.current = {
          name: nextName,
          slug: nextSlug,
          title: nextTitle,
          description: nextDescription,
          logoUrl: nextLogo,
          heroBgUrl: nextHeroBg,
          themeColor: nextTheme,
          heroText: nextHero,
          footerText: nextFooter,
          email: nextEmail,
          phone: nextPhone,
          address: nextAddress,
        };
        setLoading(false);
      },
    );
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

  async function handleHeroBg(file: File | undefined) {
    if (!file || !token) return;
    setUploadingBg(true);
    try {
      const compressed = await compressImageToWebp(file, { maxDimension: 1920 });
      const uploaded = await uploadsApi.uploadImage(token, compressed.dataUrl, "cover");
      setHeroBgUrl(uploaded.url);
      toast.success("Hero background uploaded.");
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : "This image could not be processed. Please choose another file.",
      );
    } finally {
      setUploadingBg(false);
      if (heroBgInputRef.current) heroBgInputRef.current.value = "";
    }
  }

  function resetBranding() {
    const snapshot = savedRef.current;
    setName(snapshot.name);
    setSlug(snapshot.slug);
    setTitle(snapshot.title);
    setDescription(snapshot.description);
    setLogoUrl(snapshot.logoUrl);
    setLogoPreview(snapshot.logoUrl);
    setHeroBgUrl(snapshot.heroBgUrl);
    setThemeColor(snapshot.themeColor);
    setHeroText(snapshot.heroText);
    setFooterText(snapshot.footerText);
    setEmail(snapshot.email);
    setPhone(snapshot.phone);
    setAddress(snapshot.address);
  }

  async function saveBranding() {
    if (!token) return;
    if (name.trim().length < 2) {
      toast.error("School name must be at least 2 characters.");
      return;
    }
    const cleanSlug = slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      toast.error(
        "Subdomain must be lowercase letters, digits and single hyphens only.",
      );
      return;
    }
    if (!/^#[0-9a-fA-F]{6}$/.test(themeColor)) {
      toast.error("Theme color must be a hex value like #2548f5.");
      return;
    }
    setSaving(true);
    try {
      const values: Record<(typeof BRANDING_KEYS)[number], string> = {
        title: title.trim(),
        description: description.trim(),
        logoUrl: logoUrl ?? "",
        heroBgUrl: heroBgUrl ?? "",
        themeColor,
        heroText: heroText.trim(),
        footerText: footerText.trim(),
        email: email.trim(),
        phone: phone.trim(),
        address: address.trim(),
      };
      await Promise.all([
        schoolsApi.updateMe(token, { name: name.trim(), slug: cleanSlug }),
        ...BRANDING_KEYS.map((key) =>
          settingsApi.upsert(token, { key, value: values[key] }),
        ),
      ]);
      savedRef.current = {
        name: name.trim(),
        slug: cleanSlug,
        title,
        description,
        logoUrl,
        heroBgUrl,
        themeColor,
        heroText,
        footerText,
        email,
        phone,
        address,
      };
      setSlug(cleanSlug);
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
      subtitle={
        slug
          ? `School portal for ${slug}.${BASE_DOMAIN}`
          : "Customize the login page your teachers and students see on your school subdomain."
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <a
            href="/app"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-o"
          >
            Admin dashboard
          </a>
          {slug ? (
            <a
              href={`https://${slug}.${BASE_DOMAIN}`}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-o"
            >
              School portal
            </a>
          ) : null}
        </div>
      }
    >
      <div className="grid gap-6">
        <SectionCard
          title="Branding"
          description="These details appear on your school subdomain landing and login pages."
        >
          <div className="grid gap-6">
            <FormField
              label="School name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder="Springfield Academy"
              required
            />

            <label className="block">
              <span className="mb-2.5 block text-sm font-medium">
                Subdomain <span className="text-red-500">*</span>
              </span>
              <div className="flex items-stretch overflow-hidden rounded-xl border border-line bg-surface focus-within:ring-2 focus-within:ring-brand/30">
                <input
                  type="text"
                  value={slug}
                  onChange={(event) =>
                    setSlug(
                      event.target.value
                        .toLowerCase()
                        .replace(/\s+/g, "-")
                        .replace(/[^a-z0-9-]/g, ""),
                    )
                  }
                  placeholder="school"
                  className="h-12 w-full bg-transparent px-4 text-sm outline-none"
                />
                <span className="flex shrink-0 items-center border-l border-line bg-alt px-4 text-sm font-semibold text-mute">
                  .lernialms.com
                </span>
              </div>
              <span className="mt-2 block text-xs text-mute">
                Your portal URL: https://
                <span className="font-semibold text-ink">{slug || "school"}</span>
                .lernialms.com. Lowercase letters, digits and hyphens. Must be unique.
              </span>
            </label>

            <FormField
              label="Title"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Springfield Academy"
              hint="Main heading shown on your school landing page. Defaults to the school name."
            />

            <FormTextarea
              label="Description"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              placeholder="Welcome to Springfield Academy's learning portal."
              rows={3}
              hint="Short introduction shown under the title."
            />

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

            <div>
              <span className="mb-2.5 block text-sm font-medium">Hero background</span>
              <div className="flex flex-wrap items-center gap-4">
                <div className="grid h-20 w-32 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-alt text-brand">
                  {heroBgUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={heroBgUrl} alt="Hero background" className="h-full w-full object-cover" />
                  ) : (
                    <Icon name="file" className="h-8 w-8" />
                  )}
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    ref={heroBgInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(event) => void handleHeroBg(event.target.files?.[0])}
                  />
                  <button
                    type="button"
                    className="btn btn-o px-4 py-2.5 text-sm"
                    onClick={() => heroBgInputRef.current?.click()}
                    disabled={uploadingBg || loading}
                  >
                    <Icon name="upload" className="h-4 w-4" />
                    {uploadingBg ? "Uploading…" : "Upload background"}
                  </button>
                  {heroBgUrl ? (
                    <button
                      type="button"
                      className="btn btn-o px-4 py-2.5 text-sm"
                      onClick={() => setHeroBgUrl(null)}
                      disabled={uploadingBg}
                    >
                      Remove
                    </button>
                  ) : null}
                </div>
              </div>
              <p className="mt-2 text-xs text-mute">
                Full-width background behind the hero. It is dimmed and blurred so the
                text stays readable. PNG, JPG, WebP or GIF, up to 5 MB.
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
                onClick={() => setPreviewOpen(true)}
                disabled={loading}
              >
                <Icon name="play" className="h-4 w-4" />
                Preview
              </button>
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

      <FormModal
        open={previewOpen}
        title="Portal preview"
        description="This is how your school portal looks with the current settings."
        size="xl"
        submitLabel="Save changes"
        submitting={saving}
        onClose={() => setPreviewOpen(false)}
        onSubmit={async () => {
          await saveBranding();
          setPreviewOpen(false);
        }}
      >
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="inline-flex rounded-full border border-line bg-alt p-1">
            <button
              type="button"
              onClick={() => setPreviewDevice("desktop")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                previewDevice === "desktop"
                  ? "bg-surface text-ink shadow"
                  : "text-mute hover:text-ink"
              }`}
            >
              <Icon name="server" className="h-3.5 w-3.5" />
              Desktop
            </button>
            <button
              type="button"
              onClick={() => setPreviewDevice("mobile")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-semibold transition-colors ${
                previewDevice === "mobile"
                  ? "bg-surface text-ink shadow"
                  : "text-mute hover:text-ink"
              }`}
            >
              <Icon name="smartphone" className="h-3.5 w-3.5" />
              Mobile
            </button>
          </div>
          <span className="truncate text-xs text-mute">
            https://{slug || "school"}.lernialms.com
          </span>
        </div>

        <div className="flex justify-center rounded-2xl bg-alt p-4">
          <div
            className={`overflow-hidden border border-line bg-surface shadow-xl transition-all ${
              previewDevice === "mobile"
                ? "w-[390px] max-w-full rounded-[2rem] ring-4 ring-ink/10"
                : "w-full rounded-2xl"
            }`}
            style={
              /^#[0-9a-fA-F]{6}$/.test(themeColor)
                ? ({ ["--brand" as string]: themeColor } as React.CSSProperties)
                : undefined
            }
          >
            <div className="flex items-center gap-2 border-b border-line bg-alt px-4 py-2.5">
              <span className="flex gap-1.5">
                <i className="h-2.5 w-2.5 rounded-full bg-red-400" />
                <i className="h-2.5 w-2.5 rounded-full bg-amber-400" />
                <i className="h-2.5 w-2.5 rounded-full bg-emerald-400" />
              </span>
              <span className="mx-auto max-w-[70%] truncate rounded-full bg-surface px-3 py-0.5 text-[11px] text-mute">
                {slug || "school"}.lernialms.com
              </span>
            </div>

            <div className="max-h-[60vh] overflow-y-auto">
              <div className="flex items-center justify-between gap-2 border-b border-line bg-surface/80 px-4 py-3 backdrop-blur">
                <span className="flex min-w-0 items-center gap-2 text-sm font-extrabold">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoPreview}
                      alt={name || "School logo"}
                      className="h-7 w-7 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand text-onb">
                      <Icon name="cap" className="h-4 w-4" />
                    </span>
                  )}
                  <span className="truncate">{name || "School name"}</span>
                </span>
              </div>

              <div className="band b-hero relative overflow-hidden px-6 py-16 text-center">
                {heroBgUrl ? (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={heroBgUrl}
                      alt=""
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 h-full w-full scale-105 object-cover opacity-70"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 bg-black/45"
                    />
                  </>
                ) : null}
                <div className="relative">
                  {logoPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={logoPreview}
                      alt={name || "School logo"}
                      className="mx-auto h-16 w-16 rounded-2xl object-cover shadow ring-1 ring-line"
                    />
                  ) : (
                    <span className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand text-onb shadow">
                      <Icon name="cap" className="h-8 w-8" />
                    </span>
                  )}
                  <span
                    className={`mt-5 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold ${
                      heroBgUrl
                        ? "border-white/30 bg-white/10 text-white"
                        : "border-line bg-surface text-mute"
                    }`}
                  >
                    <i className="h-2 w-2 rounded-full bg-sun" />
                    {name || "School name"}
                  </span>
                  <h3
                    className={`mx-auto mt-4 max-w-2xl font-bold leading-tight ${
                      previewDevice === "mobile" ? "text-2xl" : "text-3xl sm:text-4xl"
                    } ${heroBgUrl ? "text-white" : ""}`}
                  >
                    {title || name || "School title"}
                  </h3>
                  <p
                    className={`mx-auto mt-3 max-w-xl text-sm ${
                      heroBgUrl ? "text-white/90" : "text-mute"
                    }`}
                  >
                    {description ||
                      heroText ||
                      "Welcome to the learning portal. Sign in to continue to your classes, materials, and assignments."}
                  </p>
                  <div
                    className={`mt-6 flex justify-center gap-2 ${
                      previewDevice === "mobile" ? "flex-col items-stretch" : "flex-wrap"
                    }`}
                  >
                    <span className="btn btn-p pointer-events-none">
                      Teacher login <Icon name="arrow" className="h-4 w-4" />
                    </span>
                    <span className="btn btn-o pointer-events-none">Student login</span>
                  </div>
                </div>
              </div>

              <div className="band b-features px-6 py-8">
                <div
                  className={`grid gap-3 ${
                    previewDevice === "mobile" ? "grid-cols-1" : "sm:grid-cols-2"
                  }`}
                >
                  <div className="tile">
                    <div className="flex items-center gap-3">
                      <span className="ico">
                        <Icon name="cap" />
                      </span>
                      <div>
                        <h4 className="font-bold">For teachers</h4>
                        <p className="text-sm text-mute">
                          Manage courses, quizzes, attendance, and grading.
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="tile">
                    <div className="flex items-center gap-3">
                      <span className="ico">
                        <Icon name="book" />
                      </span>
                      <div>
                        <h4 className="font-bold">For students</h4>
                        <p className="text-sm text-mute">
                          Join classes, learn, and submit your work.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div className="bg-[#0b1020] text-slate-200">
                <div
                  className={`mx-auto w-[min(96%,1360px)] px-2 py-8 sm:px-4 ${
                    previewDevice === "mobile" ? "px-4" : ""
                  }`}
                >
                  <div
                    className={`grid gap-6 ${
                      previewDevice === "mobile"
                        ? "grid-cols-1"
                        : "md:grid-cols-2 lg:grid-cols-6"
                    }`}
                  >
                    <div className={previewDevice === "mobile" ? "" : "lg:col-span-2"}>
                      <span className="flex items-center gap-2 text-base font-extrabold text-white">
                        {logoPreview ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={logoPreview}
                            alt={name || "School logo"}
                            className="h-8 w-8 rounded-lg object-cover"
                          />
                        ) : (
                          <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-onb">
                            <Icon name="cap" className="h-4 w-4" />
                          </span>
                        )}
                        {name || "School name"}
                      </span>
                      <p className="mt-3 text-sm leading-relaxed text-slate-400">
                        {footerText || "A learning management system powered by LerniaLMS."}
                      </p>
                      {email || phone || address ? (
                        <div className="mt-3 space-y-1 text-sm text-slate-400">
                          {address ? <p>{address}</p> : null}
                          {phone ? <p>{phone}</p> : null}
                          {email ? (
                            <p className="font-semibold text-brand">{email}</p>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400">
                        School
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-slate-300">
                        <li>About</li>
                        <li>Contact</li>
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400">
                        Legal
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-slate-300">
                        <li>Terms and conditions</li>
                        <li>Privacy policy</li>
                      </ul>
                    </div>

                    <div>
                      <p className="text-xs font-extrabold uppercase tracking-[0.16em] text-slate-400">
                        Resources
                      </p>
                      <ul className="mt-3 space-y-2 text-sm text-slate-300">
                        <li>Help center</li>
                        <li>Status</li>
                      </ul>
                    </div>
                  </div>

                  <div className="mt-6 border-t border-white/10 pt-4 text-[11px] text-slate-500">
                    © {new Date().getFullYear()} {name || "School name"}. Powered by LerniaLMS.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </FormModal>
    </RoleDashboardPage>
  );
}
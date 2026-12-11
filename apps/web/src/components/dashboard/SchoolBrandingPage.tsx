"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";

import { Icon } from "@/components/ui/Icon";
import { useToast } from "@/components/ui/Toast";
import { useAuth } from "@/lib/auth";
import { authApi, settingsApi, schoolsApi, uploadsApi } from "@/lib/api";
import { refreshSchoolBranding } from "@/lib/useSchoolBranding";
import { compressImageToWebp, ImageCompressionError } from "@/lib/image";
import { writeSchoolPortalPreview } from "@/lib/schoolPortalPreview";
import { RoleDashboardPage } from "./RoleDashboardPage";
import { FormField, FormTextarea } from "./PageKit";
import { SectionCard } from "./Primitives";
import { PageLoadingSkeleton } from "@/components/ui/Skeleton";

const ADMIN_ROLE = "ADMIN" as const;

const BASE_DOMAIN = (
  process.env.NEXT_PUBLIC_BASE_DOMAIN ?? "lernialms.com"
).toLowerCase();

const BRANDING_KEYS = [
  "title",
  "description",
  // The portal has its own logo, separate from the institution profile logo.
  "portalLogoUrl",
  "heroBgUrl",
  "themeColor",
  "heroText",
  "footerText",
  "email",
  "phone",
  "address",
] as const;

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export function SchoolBrandingPage() {
  const t = useTranslations("dashboard.schoolBrandingPage");
  const { accessToken: token, user, updateUser } = useAuth();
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
  const [slugCheck, setSlugCheck] = useState<
    | { status: "idle" }
    | { status: "checking" }
    | { status: "available" | "taken" | "reserved" | "invalid"; slug: string }
  >({ status: "idle" });
  const [uploading, setUploading] = useState(false);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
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

  const safeThemeColor = HEX_COLOR.test(themeColor) ? themeColor : "#2548f5";
  const portalSlug = slug || "school";
  const portalUrl = `https://${portalSlug}.${BASE_DOMAIN}`;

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
        const nextLogo = get("portalLogoUrl") || null;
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
      toast.success(t("logoUploaded"));
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : t("thisImageCouldNotBeProcessed"),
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
      toast.success(t("heroBackgroundUploaded"));
    } catch (caught) {
      toast.error(
        caught instanceof ImageCompressionError
          ? caught.message
          : t("thisImageCouldNotBeProcessed"),
      );
    } finally {
      setUploadingBg(false);
      if (heroBgInputRef.current) heroBgInputRef.current.value = "";
    }
  }

  function openPreview() {
    writeSchoolPortalPreview({
      name: name.trim(),
      slug: slug.trim().toLowerCase(),
      title: title.trim(),
      description: description.trim(),
      logoUrl: logoUrl ?? logoPreview,
      heroBgUrl,
      themeColor: safeThemeColor,
      heroText: heroText.trim(),
      footerText: footerText.trim(),
      email: email.trim(),
      phone: phone.trim(),
      address: address.trim(),
    });
    window.open("/app/school-site/preview", "_blank", "noopener,noreferrer");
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

  // Live availability check while editing the subdomain: warn immediately
  // when the chosen address is taken by another school or reserved, instead
  // of only failing at save time.
  useEffect(() => {
    const clean = slug.trim().toLowerCase();

    if (!clean || clean === savedRef.current.slug) {
      setSlugCheck({ status: "idle" });
      return;
    }

    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(clean)) {
      setSlugCheck({ status: "invalid", slug: clean });
      return;
    }

    setSlugCheck({ status: "checking" });
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const info = await authApi.checkSubdomain("", {
          slug: clean,
          schoolId: user?.schoolId,
        });
        if (cancelled) return;
        setSlugCheck({
          status: info.reserved
            ? "reserved"
            : info.available
              ? "available"
              : "taken",
          slug: clean,
        });
      } catch {
        if (!cancelled) {
          setSlugCheck({ status: "idle" });
        }
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug, user?.schoolId]);

  async function saveBranding() {
    if (!token) return;
    if (name.trim().length < 2) {
      toast.error(t("schoolNameMustBeAtLeast"));
      return;
    }
    const cleanSlug = slug.trim().toLowerCase();
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(cleanSlug)) {
      toast.error(
        t("subdomainRules"),
      );
      return;
    }
    if (cleanSlug !== savedRef.current.slug) {
      if (slugCheck.status === "checking") {
        toast.error(t("subdomainChecking"));
        return;
      }
      if (slugCheck.status === "taken") {
        toast.error(
          t("subdomainTakenEdit", {
            url: `${cleanSlug}.${BASE_DOMAIN}`,
          }),
        );
        return;
      }
      if (slugCheck.status === "reserved") {
        toast.error(
          t("subdomainReserved", { url: `${cleanSlug}.${BASE_DOMAIN}` }),
        );
        return;
      }
    }
    if (!HEX_COLOR.test(themeColor)) {
      toast.error(t("themeColorMustBeAHex"));
      return;
    }
    setSaving(true);
    try {
      const values: Record<(typeof BRANDING_KEYS)[number], string> = {
        title: title.trim(),
        description: description.trim(),
        portalLogoUrl: logoUrl ?? "",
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
      if (user) updateUser({ ...user, schoolName: name.trim() });
      refreshSchoolBranding();
      toast.success(t("schoolPortalUpdated"));
    } catch (e: any) {
      const message = String(e?.message ?? "");
      if (/already taken/i.test(message)) {
        toast.error(
          t("subdomainTakenEdit", { url: `${cleanSlug}.${BASE_DOMAIN}` }),
        );
      } else if (/reserved/i.test(message)) {
        toast.error(
          t("subdomainReserved", { url: `${cleanSlug}.${BASE_DOMAIN}` }),
        );
      } else {
        toast.error(e?.message ?? t("failedToSaveBranding"));
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <RoleDashboardPage
      role={ADMIN_ROLE}
      title={t("schoolPortal")}
      subtitle={
        slug
          ? t("schoolPortalFor", { host: `${slug}.${BASE_DOMAIN}` })
          : t("customizeTheLoginPageYourTeachers")
      }
      actions={
        <div className="flex flex-wrap gap-2">
          <a
            href="/app"
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-o"
          >
            {t("adminDashboard")}
          </a>
          {slug ? (
            <a
              href={portalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-o"
            >{t("schoolPortal")}</a>
          ) : null}
        </div>
      }
    >
      {loading ? (
        <PageLoadingSkeleton cards={1} />
      ) : (
        <div className="grid gap-6">
          <section className="panel overflow-hidden rounded-2xl">
            <div className="relative h-40 overflow-hidden sm:h-52">
              {heroBgUrl ? (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={heroBgUrl}
                    alt=""
                    aria-hidden="true"
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/30 to-black/10"
                  />
                </>
              ) : (
                <>
                  <div className="b-hero absolute inset-0" aria-hidden="true" />
                  <span
                    aria-hidden="true"
                    className="absolute inset-0 bg-gradient-to-t from-brand/10 via-brand/5 to-transparent"
                  />
                </>
              )}

              <div className="absolute inset-x-0 top-0 z-20 flex flex-wrap items-start justify-between gap-3 p-4">
                <span
                  className={`inline-flex max-w-full items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold backdrop-blur ${
                    heroBgUrl
                      ? "border-white/25 bg-white/10 text-white"
                      : "border-line bg-surface/90 text-mute"
                  }`}
                >
                  <Icon name="globe" className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{portalSlug}.{BASE_DOMAIN}</span>
                </span>

                <div className="flex flex-wrap justify-end gap-2">
                  <input
                    ref={heroBgInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(event) => void handleHeroBg(event.target.files?.[0])}
                  />
                  <button
                    type="button"
                    className="btn btn-o inline-flex items-center gap-1.5 bg-surface/90 px-3 py-2 text-xs backdrop-blur disabled:opacity-60"
                    onClick={() => heroBgInputRef.current?.click()}
                    disabled={uploadingBg}
                  >
                    <Icon name="upload" className="h-3.5 w-3.5" />
                    {uploadingBg
                      ? t("uploading")
                      : heroBgUrl
                        ? t("replaceBackground")
                        : t("uploadBackground")}
                  </button>
                  {heroBgUrl ? (
                    <button
                      type="button"
                      className="btn btn-o inline-flex items-center gap-1.5 bg-surface/90 px-3 py-2 text-xs backdrop-blur"
                      onClick={() => setHeroBgUrl(null)}
                      disabled={uploadingBg}
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />{t("remove")}</button>
                  ) : null}
                </div>
              </div>
            </div>

            <div className="relative z-10 px-5 pb-6 sm:px-6">
              <div className="-mt-12 flex flex-col gap-4 sm:-mt-14 sm:flex-row sm:items-end sm:justify-between">
                <div className="flex min-w-0 items-end gap-4">
                  <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-surface bg-alt text-brand shadow-sm sm:h-24 sm:w-24">
                    {logoPreview ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={logoPreview}
                        alt={t("schoolLogo")}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Icon name="cap" className="h-9 w-9" />
                    )}
                  </div>
                  <div className="min-w-0 pb-1">
                    <h2 className="f truncate text-xl font-bold">
                      {name || t("yourSchool")}
                    </h2>
                    <a
                      href={portalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1 inline-flex max-w-full items-center gap-1.5 text-sm font-semibold text-brand hover:underline"
                    >
                      <Icon name="globe" className="h-4 w-4 shrink-0" />
                      <span className="truncate">{portalSlug}.{BASE_DOMAIN}</span>
                    </a>
                    <span className="mt-2 flex items-center gap-1.5 text-[11px] text-mute">
                      <i
                        className="h-2.5 w-2.5 rounded-full border border-line"
                        style={{ background: safeThemeColor }}
                      />
                      {safeThemeColor}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pb-1">
                  <input
                    ref={logoInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp,image/gif"
                    className="hidden"
                    onChange={(event) => void handleLogo(event.target.files?.[0])}
                  />
                  <button
                    type="button"
                    className="btn btn-o inline-flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-60"
                    onClick={() => logoInputRef.current?.click()}
                    disabled={uploading}
                  >
                    <Icon name="upload" className="h-3.5 w-3.5" />
                    {uploading ? t("uploading") : t("uploadLogo")}
                  </button>
                  {logoPreview ? (
                    <button
                      type="button"
                      className="btn btn-o inline-flex items-center gap-1.5 px-3 py-2 text-xs"
                      onClick={() => {
                        setLogoUrl(null);
                        setLogoPreview(null);
                      }}
                      disabled={uploading}
                    >
                      <Icon name="trash" className="h-3.5 w-3.5" />{t("remove")}</button>
                  ) : null}
                </div>
              </div>

              <p className="mt-4 text-xs text-mute">
                {t("logoAndHeroUploadHint")}
              </p>
              <p className="mt-1 text-xs text-mute">{t("portalLogoNote")}</p>

              <div className="mt-5 grid gap-5 border-t border-line pt-5 md:grid-cols-2">
                <FormField
                  label={t("schoolName")}
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t("schoolNamePlaceholder")}
                  required
                />

                <label className="block">
                  <span className="mb-2.5 block text-sm font-medium">{t("subdomain")}<span className="text-red-500">*</span>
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
                      placeholder={"school"}
                      className="h-12 w-full bg-transparent px-4 text-sm outline-none"
                    />
                    <span className="flex shrink-0 items-center border-l border-line bg-alt px-4 text-sm font-semibold text-mute">
                      .{BASE_DOMAIN}
                    </span>
                  </div>
                  <span className="mt-2 block text-xs text-mute">
                    Portal address:{" "}
                    <span className="font-semibold text-ink">
                      {portalSlug}.{BASE_DOMAIN}
                    </span>{t("lowercaseLettersDigitsAndHyphensOnly")}</span>
                  {slugCheck.status === "checking" ? (
                    <span className="mt-1.5 block text-xs text-mute">
                      {t("subdomainChecking")}
                    </span>
                  ) : slugCheck.status === "available" ? (
                    <span className="mt-1.5 flex items-center gap-1.5 break-all text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                      <Icon name="check" className="h-3.5 w-3.5 shrink-0" />
                      {t("subdomainAvailablePortal", {
                        url: `${slugCheck.slug}.${BASE_DOMAIN}`,
                      })}
                    </span>
                  ) : slugCheck.status === "taken" ? (
                    <span className="mt-1.5 flex items-center gap-1.5 break-all text-xs font-semibold text-red-600 dark:text-red-400">
                      <Icon name="shield" className="h-3.5 w-3.5 shrink-0" />
                      {t("subdomainTakenEdit", {
                        url: `${slugCheck.slug}.${BASE_DOMAIN}`,
                      })}
                    </span>
                  ) : slugCheck.status === "reserved" ? (
                    <span className="mt-1.5 flex items-center gap-1.5 break-all text-xs font-semibold text-red-600 dark:text-red-400">
                      <Icon name="shield" className="h-3.5 w-3.5 shrink-0" />
                      {t("subdomainReserved", {
                        url: `${slugCheck.slug}.${BASE_DOMAIN}`,
                      })}
                    </span>
                  ) : slugCheck.status === "invalid" ? (
                    <span className="mt-1.5 block text-xs font-semibold text-red-600 dark:text-red-400">
                      {t("subdomainRules")}
                    </span>
                  ) : slug.trim() &&
                    slug.trim().toLowerCase() === savedRef.current.slug ? (
                    <span className="mt-1.5 block text-xs text-mute">
                      {t("subdomainCurrent")}
                    </span>
                  ) : null}
                </label>
              </div>
            </div>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard
              title={t("landingContent")}
              description={t("theHeadlineAndIntroductionShownIn")}
            >
              <div className="grid gap-5">
                <FormField
                  label={t("title")}
                  value={title}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder={t("schoolNamePlaceholder")}
                  hint={t("mainHeadingOnYourLandingPage")}
                />

                <FormTextarea
                  label={t("description")}
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t("welcomeToSpringfieldAcademySLearning")}
                  rows={5}
                  hint={t("shortIntroductionShownUnderTheTitle")}
                />
              </div>
            </SectionCard>

            <SectionCard
              title={t("heroAndAccent")}
              description={t("theHeroMessageAndTheColor")}
            >
              <div className="grid gap-5">
                <FormTextarea
                  label={t("heroText")}
                  value={heroText}
                  onChange={(event) => setHeroText(event.target.value)}
                  placeholder={t("welcomeToTheLearningPortal")}
                  rows={5}
                  hint={t("alternateMessageShownUnderTheSchool")}
                />

                <FormField
                  label={t("themeColor")}
                  hint={t("hexColorUsedForAccentsAcross")}
                >
                  <div className="flex items-stretch gap-2">
                    <span
                      className="h-12 w-12 shrink-0 rounded-xl border border-line"
                      style={{ background: safeThemeColor }}
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={themeColor}
                      onChange={(event) => setThemeColor(event.target.value)}
                      placeholder="#2548f5"
                      className="h-12 w-full rounded-xl border border-line bg-surface px-4 text-sm outline-none focus:ring-2 focus:ring-brand/30"
                    />
                    <input
                      type="color"
                      value={safeThemeColor}
                      onChange={(event) => setThemeColor(event.target.value)}
                      aria-label={t("pickThemeColor")}
                      className="h-12 w-12 shrink-0 cursor-pointer rounded-xl border border-line bg-surface p-1"
                    />
                  </div>
                </FormField>
              </div>
            </SectionCard>
          </div>

          <SectionCard
            title={t("footer")}
            description={t("contactDetailsAndFooterTextShown")}
          >
            <div className="grid gap-5 md:grid-cols-2">
              <FormTextarea
                label={t("footerText")}
                value={footerText}
                onChange={(event) => setFooterText(event.target.value)}
                placeholder={t("aLearningManagementSystemPoweredBy")}
                rows={3}
                className="md:col-span-2"
              />

              <FormField
                label={t("contactEmail")}
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder="info@school.sch.id"
              />

              <FormField
                label={t("contactPhone")}
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                placeholder="+62 812-3456-7890"
              />

              <FormTextarea
                label={t("address")}
                value={address}
                onChange={(event) => setAddress(event.target.value)}
                placeholder={t("schoolAddress")}
                rows={2}
                className="md:col-span-2"
              />
            </div>
          </SectionCard>

          <div className="panel flex flex-col gap-3 rounded-2xl px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-mute">
              These details appear on{" "}
              <span className="font-semibold text-ink">{portalSlug}.{BASE_DOMAIN}</span>{t("contactInformationIsShownInThe")}</p>
            <div className="flex flex-wrap justify-end gap-2">
              <button
                type="button"
                className="btn btn-o px-4 py-2.5 text-sm"
                onClick={openPreview}
              >
                <Icon name="play" className="h-4 w-4" />{t("preview")}</button>
              <button
                type="button"
                className="btn btn-o px-4 py-2.5 text-sm"
                onClick={resetBranding}
                disabled={saving}
              >{t("cancel")}</button>
              <button
                type="button"
                className="btn btn-p px-4 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-60"
                onClick={() => void saveBranding()}
                disabled={saving || uploading || uploadingBg}
              >
                {saving ? t("saving") : t("saveChanges")}
              </button>
            </div>
          </div>
        </div>
      )}
    </RoleDashboardPage>
  );
}

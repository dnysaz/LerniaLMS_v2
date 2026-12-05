"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type UIEvent } from "react";
import { usePathname } from "next/navigation";

import { Icon } from "@/components/ui/Icon";
import { planBreakdown } from "@/lib/planPricing";

export type ApiPlan = {
  id: string;
  name: string;
  pricePerStudent: number;
  maxStudents: number;
  maxTeachers: number;
  maxAdmins?: number;
  cycle: string;
  taxPercentage: number;
  discountPercentage: number;
  features?: string | null;
  recommended?: boolean;
  isPopular?: boolean;
  showDiscount?: boolean;
};

function rupiah(value: number): string {
  return `Rp${Math.round(value).toLocaleString("id-ID")}`;
}

// Cards fully visible on desktop. The next card intentionally peeks out so
// users know the row can be scrolled horizontally.
const MAX_VISIBLE = 3;

type PricingProps = {
  showIntro?: boolean;
};

export function Pricing({ showIntro = true }: PricingProps) {
  const pathname = usePathname();
  const [apiPlans, setApiPlans] = useState<ApiPlan[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch("/api/plans")
      .then((res) => res.json())
      .then((res) => {
        if (!cancelled && Array.isArray(res)) {
          setApiPlans(res as ApiPlan[]);
          setFailed(false);
        } else if (!cancelled) {
          setFailed(true);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setFailed(true);
          console.error("Failed to load plans:", err);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [pathname]);

  const plans = apiPlans ?? [];
  // Sort plans: Free Package (pricePerStudent === 0) first, then others by price
  const freePlan = plans.find((p) => p.pricePerStudent === 0);
  const otherPlans = plans.filter((p) => p.pricePerStudent > 0);
  otherPlans.sort((a, b) => b.pricePerStudent - a.pricePerStudent);
  const sortedPlans = freePlan ? [freePlan, ...otherPlans] : plans;
  const visiblePlans = sortedPlans.slice(0, 6);

  // Add Custom Pricing card at the end
  const customPricingCard: ApiPlan = {
    id: "custom-pricing",
    name: "Custom Pricing",
    pricePerStudent: 0,
    maxStudents: 0,
    maxTeachers: 0,
    maxAdmins: 0,
    cycle: "1",
    taxPercentage: 0,
    discountPercentage: 0,
    features: "Request a plan that fits your institution\\nCustom student count\\nCustom teacher count\\nCustom billing cycle\\nCustom pricing",
    recommended: false,
    showDiscount: false,
  };
  const allPlans = [...visiblePlans, customPricingCard];
  const useCarouselAll = allPlans.length > MAX_VISIBLE;

  const gridClass = `
    grid gap-4
    ${allPlans.length >= 3 ? "lg:grid-cols-3" : "lg:grid-cols-2"}
    ${showIntro ? "mt-12" : ""}
  `.trim();

  return (
    <section id="pricing" className="band b-pricing">
      <span
        aria-hidden="true"
        className="blob"
        data-speed={-0.08}
        style={{
          width: 360,
          height: 360,
          background: "var(--brand)",
          right: -80,
          top: "20%",
        }}
      />

      <div className="wrap max-w-[1600px] mx-auto px-4 py-16 md:px-14">
        {showIntro ? (
          <>

            <h2 className="rv max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
              Simple pricing — per student, per month.
            </h2>
            <p className="rv mt-4 max-w-xl text-mute">
              Simple, per-student pricing. The more students, the lower the cost per
              student. No hidden fees — all prices are open from the start.
            </p>
          </>
        ) : null}

        {/* Always try to show plans, even if loading */}
        {allPlans.length > 0 ? (
          useCarouselAll ? (
            <PlanCarousel plans={allPlans} showIntro={showIntro} />
          ) : (
            <div className={gridClass}>
              {allPlans.map((plan) => (
                <PlanCard key={plan.id} plan={plan} />
              ))}
            </div>
          )
        ) : failed ? (
          <p className={`text-sm text-mute ${showIntro ? "mt-12" : ""}`}>
            Could not load plans. Please try again later.
          </p>
        ) : loading ? (
          <p className={`text-sm text-mute ${showIntro ? "mt-12" : ""}`}>
            Loading plans…
          </p>
        ) : (
          <p className={`text-sm text-mute ${showIntro ? "mt-12" : ""}`}>
            No plans available yet. Please check back soon or{" "}
            <Link href="/custom-pricing" className="font-bold text-brand underline">
              request custom pricing
            </Link>
            .
          </p>
        )}

        <p className="mt-8 text-sm text-mute">
          Need something different?{" "}
          <Link
            href="/custom-pricing"
            className="font-bold text-brand underline"
          >
            Request custom pricing
          </Link>
        </p>
      </div>
    </section>
  );
}

export function PlanCard({
  plan,
  featured,
  cta,
  customPricingHref = "/custom-pricing",
}: {
  plan: ApiPlan;
  featured?: boolean;
  cta?: { label: string; onClick: () => void; disabled?: boolean };
  customPricingHref?: string;
}) {
  const isCustomPricing = plan.id === "custom-pricing";

  if (isCustomPricing) {
    const customFeatures = [
      "Custom student count",
      "Custom teacher count",
      "Custom billing cycle",
      "Negotiable pricing",
      "Tailored to your institution",
    ];
    return (
      <div className="relative h-full">
        <div className="relative flex h-full flex-col overflow-hidden rounded-2xl p-6 panel">
          <h3 className="flex items-center gap-2 text-base font-bold">
            Custom Pricing
          </h3>

          <div className="mt-4">
            <p className="f text-3xl font-bold">Custom</p>
          </div>
          <p className="text-sm opacity-70">per student / month</p>
          <p className="mt-1 text-xs font-semibold text-mute">
            Billed per agreed cycle
          </p>

          <ul className="mt-5 flex-1 space-y-2 text-sm font-medium">
            {customFeatures.map((feature, index) => (
              <li key={`custom-${index}`} className="flex items-start gap-2">
                <span className="mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border border-brand text-brand text-xs">
                  <Icon name="check" className="h-3.5 w-3.5" />
                </span>
                <span className="text-onbg/90">{feature}</span>
              </li>
            ))}
          </ul>

          <Link href={customPricingHref} className="btn mt-6 btn-o">
            Request custom pricing
          </Link>
        </div>
      </div>
    );
  }

  const featureLines = plan.features
    ? plan.features.split("\n").map((line) => line.trim()).filter(Boolean)
    : [];

  const isFree = plan.pricePerStudent === 0;

  const perks = [
    `Up to ${plan.maxStudents} students`,
    `${plan.maxTeachers} teacher${plan.maxTeachers === 1 ? "" : "s"}`,
    `${plan.maxAdmins ?? 1} admin account${(plan.maxAdmins ?? 1) === 1 ? "" : "s"}`,
    ...(isFree
      ? []
      : [plan.cycle === "1" ? "Billed monthly" : `Billed every ${plan.cycle} months`]),
  ];

  if (plan.features && plan.features.trim()) {
    perks.push(...featureLines);
  }

  const showDiscount = Boolean(plan.showDiscount && plan.discountPercentage > 0);
  const isRecommended = Boolean(plan.recommended || plan.isPopular);

  const months = Number(plan.cycle) || 1;
  const students = plan.maxStudents || 1;
  const {
    subtotal: baseTotal,
    discount: discountTotal,
    tax: taxTotal,
    total: grandTotal,
  } = planBreakdown(plan, months);

  return (
    <div className="relative h-full">
      {showDiscount ? (
        <span className="absolute -top-3 left-5 z-10 -rotate-2 rounded-full bg-sun px-3 py-0.5 text-xs font-bold text-[#0D1220] shadow-lg">
          Discount {plan.discountPercentage}%
        </span>
      ) : null}

      <div
        className={`relative flex h-full flex-col overflow-hidden rounded-2xl p-6 ${
          isRecommended ? "text-bg" : "panel"
        }`}
        style={
  plan.isPopular
    ? { background: "linear-gradient(135deg, var(--ink) 0%, #0a1020 100%)" }
    : isRecommended ? { background: "var(--ink)" } : undefined
}
      >
        <h3 className="flex items-center gap-2 text-base font-bold">
          {plan.name}
          {isRecommended ? (
            <span className="rounded-full bg-sun px-2.5 py-0.5 text-xs font-bold text-[#0D1220]">
              Recommended
            </span>
          ) : null}
        </h3>

        <div className="mt-4">
          {showDiscount ? (
            <p className="text-sm font-semibold opacity-60 line-through">
              {rupiah(plan.pricePerStudent)}
            </p>
          ) : null}
          <p className="f text-3xl font-bold">{rupiah(plan.pricePerStudent)}</p>
        </div>
        <p className="text-sm opacity-70">per student / month</p>
        {isFree ? (
          <p className="mt-1 text-xs font-semibold text-mute">
            Free forever — no time limit
          </p>
        ) : null}

        <ul className="mt-5 flex-1 space-y-2 text-sm font-medium">
          {perks.map((perk, index) => (
            <li
              key={`${plan.id}-${index}`}
              className="flex items-start gap-2"
            >
              <span
                className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border text-xs ${
                  isRecommended ? "border-sun text-sun" : "border-brand text-brand"
                }`}
              >
                <Icon name="check" className="h-3.5 w-3.5" />
              </span>
              <span className="text-onbg/90">{perk}</span>
            </li>
          ))}
        </ul>

        {!isFree ? (
          <div
            className={`mt-4 rounded-xl border p-3 text-xs ${
              isRecommended
                ? "border-white/15 bg-white/5"
                : "border-line/70 bg-surface/60"
            }`}
          >
            <p className="mb-2 text-[11px] font-semibold opacity-60">
              Price for up to {students} students
            </p>
            <div className="flex items-center justify-between gap-2">
              <span className="opacity-60">Subtotal ({months} mo)</span>
              <span className="font-semibold">{rupiah(baseTotal)}</span>
            </div>
            {plan.discountPercentage > 0 ? (
              <div
                className={`mt-1 flex items-center justify-between gap-2 ${
                  isRecommended ? "text-sun" : "text-brand"
                }`}
              >
                <span>Discount ({plan.discountPercentage}%)</span>
                <span className="font-semibold">−{rupiah(discountTotal)}</span>
              </div>
            ) : null}
            {plan.taxPercentage > 0 ? (
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="opacity-60">Tax ({plan.taxPercentage}%)</span>
                <span className="font-semibold">+{rupiah(taxTotal)}</span>
              </div>
            ) : null}
            <div
              className={`mt-2 flex items-center justify-between gap-2 border-t pt-2 text-sm font-bold ${
                isRecommended ? "border-white/15" : "border-line/70"
              }`}
            >
              <span>Total ({months} mo)</span>
              <span>{rupiah(grandTotal)}</span>
            </div>
          </div>
        ) : null}

        {cta ? (
          <button
            type="button"
            onClick={cta.onClick}
            disabled={cta.disabled}
            className={`btn mt-6 disabled:cursor-not-allowed disabled:opacity-60 ${
              isRecommended ? "bg-sun text-[#0D1220]" : "btn-o"
            }`}
          >
            {cta.label}
          </button>
        ) : (
          <Link
            href="/register"
            className={`btn mt-6 ${
              isRecommended ? "bg-sun text-[#0D1220]" : isFree ? "bg-ink text-onb" : "btn-o"
            }`}
          >
            {isFree ? "Try Now!" : `Choose ${plan.name}`}
          </Link>
        )}
      </div>
    </div>
  );
}

export function PlanCarousel({
  plans,
  showIntro,
  ctaFor,
  customPricingHref,
}: {
  plans: ApiPlan[];
  showIntro: boolean;
  ctaFor?: (plan: ApiPlan) =>
    | { label: string; onClick: () => void; disabled?: boolean }
    | undefined;
  customPricingHref?: string;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  const [maxIndex, setMaxIndex] = useState(Math.max(0, plans.length - MAX_VISIBLE));
  const [step, setStep] = useState(0);

  useEffect(() => {
    function measure() {
      const track = trackRef.current;
      if (!track) return;
      const card = track.querySelector<HTMLElement>("[data-plan-card]");
      const cardWidth = card ? card.getBoundingClientRect().width : 0;
      const nextStep = cardWidth + 16;
      const maxScroll = track.scrollWidth - track.clientWidth;
      setStep(nextStep);
      setMaxIndex(
        nextStep > 0
          ? Math.max(0, Math.ceil(maxScroll / nextStep - 0.05))
          : Math.max(0, plans.length - MAX_VISIBLE),
      );
    }

    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [plans.length]);

  function scrollTo(next: number) {
    const clamped = Math.max(0, Math.min(maxIndex, next));
    setIndex(clamped);
    const track = trackRef.current;
    if (!track) return;
    const maxScroll = track.scrollWidth - track.clientWidth;
    const width = step || 0;
    const left = Math.min(clamped * width, Math.max(0, maxScroll));
    track.scrollTo({ left, behavior: "smooth" });
  }

  // Keep the dots in sync when the user drags/swipes the track directly,
  // not only when the arrow buttons are pressed.
  function handleScroll(event: UIEvent<HTMLDivElement>) {
    const track = event.currentTarget;
    const card = track.querySelector<HTMLElement>("[data-plan-card]");
    const stride =
      step || (card ? card.getBoundingClientRect().width + 16 : 0);
    if (!stride) return;

    const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
    const atEnd = maxScroll > 0 && track.scrollLeft >= maxScroll - 2;
    const nearest = atEnd
      ? maxIndex
      : Math.round(track.scrollLeft / stride);

    setIndex(Math.max(0, Math.min(maxIndex, nearest)));
  }

  return (
    <div className={showIntro ? "mt-12" : ""}>
      <div className="mb-4 flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={() => scrollTo(index - 1)}
          disabled={index === 0}
          aria-label="Previous plans"
          className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-mute transition-colors hover:border-brand hover:text-brand disabled:opacity-40"
        >
          <Icon name="arrow" className="h-4 w-4 rotate-180" />
        </button>
        <button
          type="button"
          onClick={() => scrollTo(index + 1)}
          disabled={index === maxIndex}
          aria-label="Next plans"
          className="grid h-10 w-10 place-items-center rounded-full border border-line bg-surface text-mute transition-colors hover:border-brand hover:text-brand disabled:opacity-40"
        >
          <Icon name="arrow" className="h-4 w-4" />
        </button>
      </div>

      <div
        ref={trackRef}
        onScroll={handleScroll}
        className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 pt-4"
        style={{ scrollbarWidth: "none" }}
        aria-label="Available plans"
      >
        {plans.map((plan, cardIndex) => (
          <div
            key={plan.id}
            data-plan-card
            className="w-[85%] shrink-0 snap-start sm:w-[48%] lg:w-[30%]"
          >
            <PlanCard
              plan={plan}
              featured={cardIndex === Math.floor(plans.length / 2)}
              cta={ctaFor?.(plan)}
              customPricingHref={customPricingHref}
            />
          </div>
        ))}
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5" aria-hidden="true">
        {Array.from({ length: maxIndex + 1 }).map((_, dot) => (
          <button
            key={dot}
            type="button"
            onClick={() => scrollTo(dot)}
            aria-label={`Go to page ${dot + 1}`}
            className={`h-2 rounded-full transition-colors ${
              dot === index ? "w-6 bg-brand" : "w-2 bg-line"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
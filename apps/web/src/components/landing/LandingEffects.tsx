"use client";

import { useEffect } from "react";

export function LandingEffects() {
  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    const progress = document.getElementById("pbar");
    const blobs = Array.from(
      document.querySelectorAll<HTMLElement>(".blob[data-speed]"),
    );
    const revealTargets = Array.from(
      document.querySelectorAll<HTMLElement>(".rv"),
    );

    revealTargets.forEach((element) => {
      const siblings = element.parentElement
        ? Array.from(element.parentElement.children)
        : [];
      const index = siblings.indexOf(element);
      element.style.transitionDelay = `${(index % 4) * 90}ms`;
    });

    let observer: IntersectionObserver | undefined;

    if (reduceMotion) {
      revealTargets.forEach((element) => element.classList.add("in"));
    } else {
      observer = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              entry.target.classList.add("in");
              observer?.unobserve(entry.target);
            }
          });
        },
        { threshold: 0.12 },
      );

      revealTargets.forEach((element) => observer?.observe(element));
    }

    let frame = 0;

    const update = () => {
      frame = 0;

      if (progress) {
        const maxScroll = Math.max(
          1,
          document.documentElement.scrollHeight - window.innerHeight,
        );
        progress.style.width = `${(window.scrollY / maxScroll) * 100}%`;
      }

      if (!reduceMotion) {
        const viewportHeight = window.innerHeight;

        blobs.forEach((blob) => {
          const parent = blob.parentElement;
          if (!parent) return;

          const rect = parent.getBoundingClientRect();
          const speed = Number.parseFloat(blob.dataset.speed ?? "0");
          const offset =
            (rect.top + rect.height / 2 - viewportHeight / 2) * speed;

          blob.style.transform = `translate3d(0, ${offset}px, 0)`;
        });
      }
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };

    update();
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, []);

  return <div id="pbar" aria-hidden="true" />;
}

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ReactLenis, useLenis, type LenisRef } from "lenis/react";
import { MotionConfig } from "framer-motion";
import { gsap, ScrollTrigger } from "@/lib/gsap";

/**
 * Global Lenis smooth-scroll root.
 *
 * Runs in `root` mode, which drives the real window scroll position, so
 * framer-motion's `useScroll` / `useInView` keep working unchanged.
 *
 * Touch devices intentionally keep native momentum scrolling (`syncTouch: false`):
 * hijacking touch scroll costs frame budget on mobile and feels worse than the
 * platform default. Smoothing applies to wheel/trackpad input.
 *
 * GSAP and Lenis share one clock: Lenis does not run its own
 * requestAnimationFrame loop (`autoRaf: false`); GSAP's ticker drives it, and
 * every Lenis scroll tells ScrollTrigger to update. So a scrubbed animation and
 * the smooth scroll always move in the same frame, without lag or jitter.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const [reduceMotion, setReduceMotion] = useState(false);
  const lenisRef = useRef<LenisRef>(null);

  useEffect(() => {
    // GSAP gives time in seconds, Lenis expects milliseconds.
    const update = (time: number) => lenisRef.current?.lenis?.raf(time * 1000);
    gsap.ticker.add(update);
    // Without this, GSAP "catches up" after a slow frame and the scroll jumps.
    gsap.ticker.lagSmoothing(0);
    return () => gsap.ticker.remove(update);
  }, []);

  // Each time Lenis moves the page, ScrollTrigger recalculates progress.
  useLenis(ScrollTrigger.update);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduceMotion(query.matches);

    const onChange = (event: MediaQueryListEvent) => setReduceMotion(event.matches);
    query.addEventListener("change", onChange);
    return () => query.removeEventListener("change", onChange);
  }, []);

  return (
    <ReactLenis
      root
      ref={lenisRef}
      options={{
        autoRaf: false,
        duration: 1.05,
        // Exponential ease-out: quick pickup, long soft settle.
        easing: (t: number) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: !reduceMotion,
        syncTouch: false,
        touchMultiplier: 1.6,
        wheelMultiplier: 1,
      }}
    >
      {/* reducedMotion="user": when the visitor asks for reduced motion,
          Framer Motion skips movement (slides, scale, rotation) in entrance
          animations and keeps only the fades. */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </ReactLenis>
  );
}

/**
 * Scrolls to a selector or offset through Lenis, falling back to the native API
 * when Lenis is unavailable (reduced motion, or before the provider mounts).
 */
export function useSmoothScrollTo() {
  const lenis = useLenis();

  return useCallback(
    (target: string | number) => {
      if (lenis) {
        // offset 0 preserves the original scrollIntoView landing position.
        lenis.scrollTo(target, { offset: 0 });
        return;
      }

      if (typeof target === "number") {
        window.scrollTo({ top: target, behavior: "smooth" });
        return;
      }

      document.querySelector(target)?.scrollIntoView({ behavior: "smooth" });
    },
    [lenis]
  );
}

export { useLenis };

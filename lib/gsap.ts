"use client";

import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";

/**
 * One place that registers the GSAP plugins, so every component imports
 * `gsap` and `ScrollTrigger` from here and never registers them twice.
 * Registering only in the browser keeps the server render free of DOM code.
 */
if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, useGSAP);
}

export { gsap, ScrollTrigger, useGSAP };

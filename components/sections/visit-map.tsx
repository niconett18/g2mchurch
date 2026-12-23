"use client";

import React, { useEffect, useRef, useState } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import { ArrowUpRight, MapPin } from "lucide-react";
import { gsap, useGSAP } from "@/lib/gsap";
import { softenMap } from "@/lib/map-style";
import {
  CHURCH_ADDRESS,
  CHURCH_LNG_LAT,
  CHURCH_NAME,
  DIRECTIONS_URL,
} from "@/lib/church";

// Free OpenFreeMap style: vector tiles, no API key.
const STYLE_URL = "https://tiles.openfreemap.org/styles/liberty";

type Camera = { lng: number; lat: number; zoom: number; pitch: number };

// Where the story starts: a wide view of Jakarta, centred near Monas.
const START: Camera = { lng: 106.8272, lat: -6.1754, zoom: 10.2, pitch: 0 };
// Where it ends: close on the church, tilted a little so it feels like arriving.
const END: Camera = { lng: CHURCH_LNG_LAT[0], lat: CHURCH_LNG_LAT[1], zoom: 15.6, pitch: 40 };

// Give up on the map (and show the address instead) if it is not drawn by then.
const LOAD_TIMEOUT_MS = 12000;

type Status = "idle" | "loading" | "ready" | "fallback";

function hasWebGL() {
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

/** Builds the coral pin and its label as plain DOM, because MapLibre owns it. */
function createMarkerElement() {
  const root = document.createElement("div");
  root.className = "church-marker";
  root.setAttribute("aria-hidden", "true");
  root.innerHTML = `
    <div class="church-marker__pin"><div class="church-marker__drop"></div></div>
    <div class="church-marker__label">
      <strong>${CHURCH_NAME}</strong>
      <span>Sundays, 10:00 AM</span>
    </div>`;
  return root;
}

export function VisitMap() {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const [isNear, setIsNear] = useState(false);
  const [status, setStatus] = useState<Status>("idle");

  // 1. Wait until the section is close to the viewport before downloading
  //    MapLibre (about 1 MB), so the first page load stays light.
  useEffect(() => {
    const wrapper = wrapperRef.current;
    if (!wrapper) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: "800px 0px" }
    );
    observer.observe(wrapper);
    return () => observer.disconnect();
  }, []);

  // 2. Load MapLibre in the browser only, create the map, and fall back to the
  //    address if WebGL is missing or the style and tiles do not arrive.
  useEffect(() => {
    if (!isNear || !containerRef.current) return;
    if (!hasWebGL()) {
      setStatus("fallback");
      return;
    }

    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    setStatus("loading");

    (async () => {
      try {
        const [maplibregl] = await Promise.all([
          import("maplibre-gl"),
          import("maplibre-gl/dist/maplibre-gl.css"),
        ]);
        if (cancelled || !containerRef.current) return;

        // The worker file is copied to /public by scripts/copy-maplibre-worker.mjs.
        maplibregl.setWorkerUrl(`/maplibre/maplibre-gl-worker.js?v=${maplibregl.getVersion()}`);

        const map = new maplibregl.Map({
          container: containerRef.current,
          style: STYLE_URL,
          center: [START.lng, START.lat],
          zoom: START.zoom,
          pitch: START.pitch,
          // Page scroll always wins: zooming needs Ctrl/Cmd + scroll, and on
          // touch screens one finger scrolls the page, two fingers move the map.
          cooperativeGestures: true,
          dragRotate: false,
          touchPitch: false,
          attributionControl: { compact: false },
        });
        mapRef.current = map;
        map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "top-right");
        map.touchZoomRotate.disableRotation();

        let loaded = false;
        let styleLoaded = false;
        let tilesDrawn = 0;
        map.on("style.load", () => {
          styleLoaded = true;
          softenMap(map);
        });
        map.on("sourcedata", (event) => {
          if (event.tile) tilesDrawn += 1;
        });
        map.on("load", () => {
          loaded = true;
          clearTimeout(timeout);
          if (cancelled) return;
          // The style arrived but no tile did: that would be an empty box.
          if (tilesDrawn === 0) {
            setStatus("fallback");
            return;
          }
          markerRef.current = new maplibregl.Marker({
            element: createMarkerElement(),
            anchor: "bottom",
          })
            .setLngLat(CHURCH_LNG_LAT)
            .addTo(map);
          setStatus("ready");
        });
        // If the style itself cannot load (blocked or offline), the visitor
        // would see an empty box, so show the address instead. A single
        // missing tile later on is not a reason to give up.
        map.on("error", () => {
          if (!styleLoaded && !loaded && !cancelled) setStatus("fallback");
        });
        timeout = setTimeout(() => {
          if (!loaded && !cancelled) setStatus("fallback");
        }, LOAD_TIMEOUT_MS);
      } catch {
        if (!cancelled) setStatus("fallback");
      }
    })();

    return () => {
      cancelled = true;
      clearTimeout(timeout);
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, [isNear]);

  // Free the WebGL context as soon as we know we will not show the map.
  useEffect(() => {
    if (status !== "fallback") return;
    markerRef.current?.remove();
    markerRef.current = null;
    mapRef.current?.remove();
    mapRef.current = null;
  }, [status]);

  // 3. The scroll story. GSAP cannot animate the map directly, so it animates
  //    a plain object (`camera`) and, on every update, hands its values to
  //    map.jumpTo(). ScrollTrigger with `scrub` ties the progress to the scroll
  //    position, so scrolling up plays it backwards.
  useGSAP(
    () => {
      const map = mapRef.current;
      const markerEl = markerRef.current?.getElement();
      if (status !== "ready" || !map || !markerEl || !wrapperRef.current) return;

      // Animate the pin's children, never markerEl itself: MapLibre moves the
      // marker element with its own CSS transform every frame.
      const pin = markerEl.querySelector(".church-marker__pin");
      const label = markerEl.querySelector(".church-marker__label");

      const arrive = gsap
        .timeline({ paused: true })
        .fromTo(
          pin,
          { y: -48, autoAlpha: 0, scale: 0.6 },
          { y: 0, autoAlpha: 1, scale: 1, duration: 0.6, ease: "bounce.out" }
        )
        .fromTo(
          label,
          { x: -10, autoAlpha: 0 },
          { x: 0, autoAlpha: 1, duration: 0.35, ease: "power2.out" },
          "-=0.2"
        );

      const mm = gsap.matchMedia();
      mm.add(
        {
          desktop: "(min-width: 1024px)",
          reduceMotion: "(prefers-reduced-motion: reduce)",
        },
        (context) => {
          const { desktop, reduceMotion } = context.conditions as {
            desktop: boolean;
            reduceMotion: boolean;
          };

          // On desktop the info card covers the left of the map, so the
          // padding shifts the visual centre to the open part on the right.
          const padding = desktop
            ? { left: 440, right: 0, top: 0, bottom: 0 }
            : { left: 0, right: 0, top: 0, bottom: 0 };
          const start = { ...START, zoom: desktop ? START.zoom : START.zoom - 0.8 };
          const apply = (c: Camera) =>
            map.jumpTo({ center: [c.lng, c.lat], zoom: c.zoom, pitch: c.pitch, padding });

          if (reduceMotion) {
            // No camera movement: show the final view and the label at once.
            apply(END);
            arrive.progress(1);
            return;
          }

          const camera = { ...start };
          apply(camera);
          // Start with the pin hidden; the timeline below drops it on arrival.
          arrive.pause(0);
          let arrived = false;

          const tl = gsap.timeline({
            defaults: { duration: 1 },
            scrollTrigger: {
              trigger: wrapperRef.current,
              start: "top 85%", // map's top edge reaches 85% down the screen
              end: "center 55%", // map's middle is a bit above the screen's middle
              scrub: true,
            },
            onUpdate: () => {
              apply(camera);
              // Drop the pin when the camera arrives, lift it if we scroll back.
              const p = tl.progress();
              if (p > 0.97 && !arrived) {
                arrived = true;
                arrive.play();
              } else if (p < 0.9 && arrived) {
                arrived = false;
                arrive.reverse();
              }
            },
          });

          // Three tweens on the same object, all from 0 to 1 on the timeline.
          // The centre moves early (power3.out) so the church is already near
          // the middle while we zoom; otherwise the last zoom steps would
          // swing the map sideways.
          tl.to(camera, { lng: END.lng, lat: END.lat, ease: "power3.out" }, 0)
            .to(camera, { zoom: END.zoom, ease: "power1.inOut" }, 0)
            .to(camera, { pitch: END.pitch, ease: "power2.in" }, 0);
        }
      );
      // useGSAP reverts everything created here (timelines, ScrollTriggers,
      // matchMedia) when the component unmounts or `status` changes.
    },
    { dependencies: [status], scope: wrapperRef, revertOnUpdate: true }
  );

  return (
    <div
      ref={wrapperRef}
      className="relative h-[420px] lg:h-[600px] w-full overflow-hidden bg-[#EFE9DD]"
    >
      {status === "fallback" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 p-6 text-center lg:items-end lg:pr-16 lg:text-right">
          <div className="w-12 h-12 bg-accent text-white flex items-center justify-center">
            <MapPin className="w-6 h-6" />
          </div>
          <p className="max-w-sm text-foreground-muted text-sm sm:text-base">{CHURCH_ADDRESS}</p>
          <a
            href={DIRECTIONS_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-accent font-medium"
          >
            Get directions <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      ) : (
        <div
          ref={containerRef}
          role="region"
          aria-label="Map of West Jakarta showing where G2M Church is"
          className={`absolute inset-0 transition-opacity duration-700 ${
            status === "ready" ? "opacity-100" : "opacity-0"
          }`}
        />
      )}
    </div>
  );
}

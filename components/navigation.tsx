"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { Menu, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLenis, useSmoothScrollTo } from "@/components/providers/smooth-scroll";

const navLinks = [
  { href: "#home", label: "Home" },
  { href: "#about", label: "About" },
  { href: "#sermons", label: "Sermons" },
  { href: "#visit", label: "Visit" },
];

export function Navigation() {
  const [isOpen, setIsOpen] = useState(false);
  const [isScrolled, setIsScrolled] = useState(false);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const lenis = useLenis();
  const scrollTo = useSmoothScrollTo();

  useEffect(() => {
    // Passive + rAF-coalesced: never blocks the scroll thread.
    let frame = 0;
    const handleScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        setIsScrolled(window.scrollY > 50);
      });
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  // Lock scrolling behind the mobile menu. Lenis owns the scroll, so stop it
  // rather than fighting over document.body.style.overflow.
  useEffect(() => {
    if (!isOpen) return;

    lenis?.stop();
    document.body.style.overflow = "hidden";

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);

    return () => {
      lenis?.start();
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, lenis]);

  // Move focus into the menu when it opens, and back to the trigger on close.
  // Skips the initial mount so we never steal focus on page load.
  const hasMounted = useRef(false);
  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      return;
    }

    if (isOpen) {
      closeButtonRef.current?.focus();
    } else {
      menuButtonRef.current?.focus({ preventScroll: true });
    }
  }, [isOpen]);

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
      e.preventDefault();
      setIsOpen(false);
      scrollTo(href);
    },
    [scrollTo]
  );

  return (
    <>
      <motion.header
        initial={{ y: -100 }}
        animate={{ y: 0 }}
        transition={{ duration: 0.6, ease: "easeOut" }}
        className={cn(
          "fixed top-0 left-0 right-0 z-50 transition-all duration-500",
          // Cream from the start: no dark bar over the cream hero. Once the page
          // scrolls, the bar gets a soft backdrop and a hairline so it reads
          // over darker sections too.
          isScrolled
            ? "bg-[#FAF7F2]/90 backdrop-blur-md border-b border-foreground/5"
            : "bg-transparent"
        )}
      >
        <nav className="container mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 sm:h-20">
            {/* Logo - using custom G2M logo */}
            <a
              href="#home"
              onClick={(e) => handleNavClick(e, "#home")}
              className="flex items-center group"
            >
              {/* The wordmark file is cropped to its ink, so the image's left edge
                  is the logo's left edge and lines up with the page content. */}
              <motion.div whileHover={{ rotate: -3 }} className="origin-left">
                <Image
                  src="/g2m-wordmark.png"
                  alt="G2M Church"
                  width={329}
                  height={174}
                  sizes="96px"
                  className="h-9 sm:h-11 md:h-12 w-auto invert"
                  priority
                />
              </motion.div>
            </a>

            {/* Desktop Navigation - pill style */}
            <div className="hidden md:flex items-center">
              <div className={cn(
                "flex items-center gap-1 p-1.5 rounded-full transition-colors duration-300",
                isScrolled ? "bg-foreground/5" : "bg-foreground/[0.04]"
              )}>
                {navLinks.map((link) => (
                  <motion.a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link.href)}
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.95 }}
                    className="px-4 py-2 text-sm font-medium transition-colors rounded-full text-foreground-muted hover:text-foreground hover:bg-white"
                  >
                    {link.label}
                  </motion.a>
                ))}
              </div>

              <motion.a
                href="#visit"
                onClick={(e) => handleNavClick(e, "#visit")}
                whileHover={{ scale: 1.05, rotate: -2 }}
                whileTap={{ scale: 0.95 }}
                className="ml-4 px-5 py-2.5 text-sm font-medium bg-foreground text-white"
              >
                Plan a Visit
              </motion.a>
            </div>

            {/* Mobile Menu Button */}
            <motion.button
              ref={menuButtonRef}
              type="button"
              onClick={() => setIsOpen(true)}
              whileHover={{ rotate: 90 }}
              transition={{ duration: 0.2 }}
              className="md:hidden w-10 h-10 sm:w-12 sm:h-12 flex items-center justify-center transition-colors rounded-lg text-foreground bg-foreground/5"
              aria-label="Open menu"
              aria-expanded={isOpen}
              aria-controls="mobile-menu"
            >
              <Menu className="h-5 w-5" />
            </motion.button>
          </div>
        </nav>
      </motion.header>

      {/* Mobile Menu - full screen takeover */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="mobile-menu"
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 md:hidden"
          >
            {/* Background */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-[#FAF7F2]"
            />

            {/* Content */}
            <div className="relative h-full flex flex-col">
              {/* Header */}
              <div className="flex items-center justify-between p-4 sm:p-6">
                <Image
                  src="/g2m-wordmark.png"
                  alt="G2M Church"
                  width={329}
                  height={174}
                  sizes="96px"
                  className="h-9 sm:h-11 w-auto invert"
                />
                <motion.button
                  ref={closeButtonRef}
                  type="button"
                  onClick={() => setIsOpen(false)}
                  whileHover={{ rotate: 90 }}
                  className="w-12 h-12 bg-foreground text-white flex items-center justify-center"
                  aria-label="Close menu"
                >
                  <X className="h-5 w-5" />
                </motion.button>
              </div>

              {/* Nav Links - big and bold */}
              <div className="flex-1 flex flex-col justify-center px-4 sm:px-6">
                {navLinks.map((link, index) => (
                  <motion.a
                    key={link.href}
                    href={link.href}
                    onClick={(e) => handleNavClick(e, link.href)}
                    initial={{ opacity: 0, x: -40 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -40 }}
                    transition={{ delay: index * 0.1 }}
                    className="text-3xl sm:text-4xl md:text-5xl font-bold py-3 sm:py-4 text-foreground hover:text-accent transition-colors border-b border-foreground/10"
                  >
                    {link.label}
                  </motion.a>
                ))}
              </div>

              {/* Bottom CTA */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 20 }}
                transition={{ delay: 0.4 }}
                className="p-4 sm:p-6 pb-8"
              >
                <a
                  href="#visit"
                  onClick={(e) => handleNavClick(e, "#visit")}
                  className="block w-full bg-accent text-white text-center py-3 sm:py-4 text-base sm:text-lg font-medium rounded-lg"
                >
                  Plan Your Visit →
                </a>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

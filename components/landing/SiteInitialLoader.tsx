"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";

const DESKTOP_HERO_IMAGES = [
  "/webnew1.webp",
  "/webnew5.webp",
  "/webnew6.webp",
  "/webnew7.webp",
  "/webnew3.webp",
  "/webnew4.webp",
];

const MOBILE_HERO_IMAGES = [
  "/newmob1.webp",
  "/newmob5.webp",
  "/newmob6.webp",
  "/newmob7.webp",
  "/newmob3.webp",
  "/newmob4.webp",
];

export default function SiteInitialLoader() {
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setMounted(true);

    if (typeof window === "undefined") return;

    // Only run on first site load per session
    if (sessionStorage.getItem("tulsiveda_loader_shown")) {
      setLoading(false);
      return;
    }

    const isMobile = window.innerWidth < 768;
    const imagesToPreload = isMobile ? MOBILE_HERO_IMAGES : DESKTOP_HERO_IMAGES;

    let cancelled = false;

    const preloadPromises = imagesToPreload.map(
      (src) =>
        new Promise<void>((resolve) => {
          const img = new window.Image();
          img.onload = () => resolve();
          img.onerror = () => resolve();
          img.src = src;
        })
    );

    const minDelay = new Promise<void>((resolve) => setTimeout(resolve, 450));
    const maxTimeout = new Promise<void>((resolve) => setTimeout(resolve, 1800));

    Promise.race([Promise.all([...preloadPromises, minDelay]), maxTimeout]).then(() => {
      if (cancelled) return;
      setLoading(false);
      sessionStorage.setItem("tulsiveda_loader_shown", "true");
    });

    return () => {
      cancelled = true;
    };
  }, []);

  if (!mounted) return null;

  return (
    <AnimatePresence>
      {loading && (
        <motion.div
          key="site-initial-loader"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.4, ease: "easeInOut" } }}
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#fafdfb]"
        >
          <div className="relative flex flex-col items-center justify-center p-6">
            <div className="relative w-28 h-28 mb-5 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full border-4 border-emerald-100 border-t-emerald-700 animate-spin" />
              <div className="relative w-20 h-20 rounded-full overflow-hidden flex items-center justify-center bg-white shadow-xs">
                <Image
                  src="/tulsiveda-logo.webp"
                  alt="Tulsi Veda Logo"
                  width={64}
                  height={64}
                  priority
                  className="object-contain"
                />
              </div>
            </div>

            <motion.h1
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              className="text-xl font-bold text-emerald-950 tracking-wider"
            >
              TULSI VEDA
            </motion.h1>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="text-xs text-emerald-700/80 font-semibold tracking-widest uppercase mt-1"
            >
              Pure Ayurvedic Wellness
            </motion.p>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

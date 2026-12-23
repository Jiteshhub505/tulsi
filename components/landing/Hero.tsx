"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import { ChevronLeft, ChevronRight, ArrowRight } from "lucide-react";
import { useLanguage } from "@/context/language-context";
import { trackButtonClick } from "@/lib/gtm";
import type { LandingProduct } from "@/lib/products/getLandingProducts";
import webNew1 from "@/public/webnew1.webp";
import webNew3 from "@/public/webnew3.webp";
import webNew4 from "@/public/webnew4.webp";
import webNew5 from "@/public/webnew5.webp";
import webNew6 from "@/public/webnew6.webp";
import webNew7 from "@/public/webnew7.webp";
import newMob1 from "@/public/newmob1.webp";
import newMob3 from "@/public/newmob3.webp";
import newMob4 from "@/public/newmob4.webp";
import newMob5 from "@/public/newmob5.webp";
import newMob6 from "@/public/newmob6.webp";
import newMob7 from "@/public/newmob7.webp";

const slides = [
  {
    id: 1,
    desktopImage: webNew1,
    mobileImage: newMob1,
    alt: "Ayur Shakti Pain Oil - Buy 1 Get 1 Free",
    keywords: ["pain", "oil", "ayur shakti"],
  },
  {
    id: 5,
    desktopImage: webNew5,
    mobileImage: newMob5,
    alt: "Piles Care - Daily care for digestive comfort",
    keywords: ["piles"],
  },
  {
    id: 6,
    desktopImage: webNew6,
    mobileImage: newMob6,
    alt: "Pure Shilajit - Energy, stamina and vitality",
    keywords: ["shilajit"],
  },
  {
    id: 7,
    desktopImage: webNew7,
    mobileImage: newMob7,
    alt: "Veda Shakti - Strength, stamina and vitality",
    keywords: ["veda shakti", "veda"],
  },
  {
    id: 3,
    desktopImage: webNew3,
    mobileImage: newMob3,
    alt: "Iron Liver - Daily liver and digestive care",
    keywords: ["liver", "iron"],
  },
  {
    id: 4,
    desktopImage: webNew4,
    mobileImage: newMob4,
    alt: "Kidney Powder - Everyday kidney care",
    keywords: ["kidney"],
  },
];

const slideVariants = {
  enter: (direction: number) => ({
    x: direction > 0 ? "100%" : "-100%",
    opacity: 1,
  }),
  center: {
    zIndex: 1,
    x: 0,
    opacity: 1,
  },
  exit: (direction: number) => ({
    zIndex: 0,
    x: direction < 0 ? "100%" : "-100%",
    opacity: 1,
  }),
};

export default function Hero({ products = [] }: { products?: LandingProduct[] }) {
  const { t } = useLanguage();
  const [[current, direction], setPage] = useState([0, 1]);

  const matchedSlideProduct = products.find((p) => {
    const text = `${p.name} ${p.title ?? ""}`.toLowerCase();
    return slides[current].keywords.some((kw) => text.includes(kw));
  });
  const currentProductHref = matchedSlideProduct?.id
    ? `/shop/${matchedSlideProduct.id}`
    : "/shop";

  const nextSlide = useCallback(() => {
    setPage(([prev]) => [prev === slides.length - 1 ? 0 : prev + 1, 1]);
  }, []);

  const prevSlide = useCallback(() => {
    setPage(([prev]) => [prev === 0 ? slides.length - 1 : prev - 1, -1]);
  }, []);

  const goToSlide = (index: number) => {
    setPage(([prev]) => [index, index > prev ? 1 : -1]);
  };

  // Continuous autoplay loop every 7 seconds (never stops)
  useEffect(() => {
    const timer = setInterval(() => {
      nextSlide();
    }, 7000);
    return () => clearInterval(timer);
  }, [nextSlide]);

  // Touch Swipe Handling
  const [touchStart, setTouchStart] = useState<number | null>(null);
  const [touchEnd, setTouchEnd] = useState<number | null>(null);
  const minSwipeDistance = 30;

  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchEnd(null);
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    const distance = touchStart - touchEnd;
    if (distance > minSwipeDistance) {
      nextSlide();
    } else if (distance < -minSwipeDistance) {
      prevSlide();
    }
  };

  return (
    <section
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="relative w-full h-[calc(100vh-88px)] md:h-[calc(100vh-96px)] overflow-hidden bg-[#fafdfb] shadow-xs touch-pan-y select-none cursor-grab active:cursor-grabbing"
    >
      <AnimatePresence initial={false} custom={direction}>
        <motion.div
          key={current}
          custom={direction}
          variants={slideVariants}
          initial="enter"
          animate="center"
          exit="exit"
          transition={{
            x: { type: "tween", ease: [0.25, 1, 0.5, 1], duration: 0.7 },
            opacity: { duration: 0.2 },
          }}
          className="absolute inset-0 w-full h-full"
        >
          {/* Hero Banner Image - Desktop vs Mobile */}
          <div className="relative w-full h-full bg-[#fafdfb]">
            {/* Desktop Image */}
            <div className="hidden md:block relative w-full h-full">
              <Image
                src={slides[current].desktopImage}
                alt={slides[current].alt}
                fill
                priority={current === 0}
                loading="eager"
                decoding="sync"
                fetchPriority={current === 0 ? "high" : "auto"}
                sizes="100vw"
                className="object-cover object-center"
              />
            </div>
            {/* Mobile/Tablet Image */}
            <div className="block md:hidden relative w-full h-full overflow-hidden">
              <Image
                src={slides[current].mobileImage}
                alt={slides[current].alt}
                fill
                priority={current === 0}
                loading="eager"
                decoding="sync"
                fetchPriority={current === 0 ? "high" : "auto"}
                sizes="100vw"
                className="object-cover object-center"
              />
            </div>
          </div>

          {/* Interactive Button Overlay */}
          <div className="absolute left-1/2 -translate-x-1/2 md:left-[8%] md:translate-x-0 top-[33%] xs:top-[34%] sm:top-[36%] md:top-[60%] bottom-auto flex flex-row items-center gap-3 sm:gap-4 md:gap-6 z-10 w-max pointer-events-auto">
            <Link
              href={currentProductHref}
              onClick={() =>
                trackButtonClick({
                  button_name: "hero_shop_now",
                  button_location: "hero_banner",
                  link_url: currentProductHref,
                  click_text: "Shop Now",
                })
              }
            >
              <button className="group relative inline-flex items-center justify-center bg-[#0c392b] hover:bg-[#06241b] text-white font-semibold rounded-full shadow-[0_4px_14px_rgba(12,57,43,0.3)] hover:shadow-[0_6px_20px_rgba(12,57,43,0.4)] transition-all duration-300 transform active:scale-95 cursor-pointer text-xs xs:text-sm sm:text-sm md:text-base lg:text-lg py-2.5 xs:py-3 sm:py-2.5 md:py-3 lg:py-3.5 px-5 xs:px-7 sm:px-6 md:px-8 lg:px-10">
                <span>{t("Shop Now")}</span>
                <ArrowRight className="ml-1 sm:ml-2 group-hover:translate-x-1 transition-transform w-3.5 h-3.5 sm:w-4 sm:h-4 md:w-5 md:h-5" />
              </button>
            </Link>
            <Link
              href="/shop"
              onClick={() =>
                trackButtonClick({
                  button_name: "hero_view_all_products",
                  button_location: "hero_banner",
                  link_url: "/shop",
                  click_text: "View All Products",
                })
              }
            >
              <button className="group inline-flex items-center justify-center bg-white/85 hover:bg-white border border-[#0c392b]/35 hover:border-[#0c392b]/60 text-[#0c392b] font-semibold rounded-full shadow-xs transition-all duration-300 active:scale-95 cursor-pointer text-xs xs:text-sm sm:text-sm md:text-base lg:text-lg py-2.5 xs:py-3 sm:py-2.5 md:py-3 lg:py-3.5 px-5 xs:px-7 sm:px-6 md:px-8 lg:px-10">
                <span>{t("View All Products")}</span>
              </button>
            </Link>
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Manual Slide Navigation Arrows (hidden on mobile; swipe works) */}
      <div className="absolute inset-0 hidden md:flex items-center justify-between px-3 md:px-6 pointer-events-none z-20">
        <button
          onClick={() => {
            trackButtonClick({
              button_name: "hero_prev_slide",
              button_location: "hero_slider",
            });
            prevSlide();
          }}
          className="pointer-events-auto rounded-full border border-black/10 bg-white/40 hover:bg-white/70 p-1 xs:p-2 sm:p-2.5 md:p-3 text-emerald-900 hover:text-emerald-950 backdrop-blur-xs transition-all duration-300 active:scale-90 shadow-xs cursor-pointer"
          aria-label="Previous Slide"
        >
          <ChevronLeft className="w-3.5 h-3.5 xs:w-4 xs:h-4 sm:w-6 sm:h-6 md:w-8 md:h-8" />
        </button>
        <button
          onClick={() => {
            trackButtonClick({
              button_name: "hero_next_slide",
              button_location: "hero_slider",
            });
            nextSlide();
          }}
          className="pointer-events-auto rounded-full border border-black/10 bg-white/40 hover:bg-white/70 p-1 xs:p-2 sm:p-2.5 md:p-3 text-emerald-900 hover:text-emerald-950 backdrop-blur-xs transition-all duration-300 active:scale-90 shadow-xs cursor-pointer"
          aria-label="Next Slide"
        >
          <ChevronRight className="w-3.5 h-3.5 xs:w-4 xs:h-4 sm:w-6 sm:h-6 md:w-8 md:h-8" />
        </button>
      </div>

      {/* Pagination Bullet Indicators */}
      <div className="absolute bottom-3 sm:bottom-4 md:bottom-6 left-1/2 -translate-x-1/2 flex gap-1.5 sm:gap-2.5 md:gap-3 z-20">
        {slides.map((_, index) => (
          <button
            key={index}
            onClick={() => {
              trackButtonClick({
                button_name: `hero_slide_bullet_${index + 1}`,
                button_location: "hero_slider",
              });
              goToSlide(index);
            }}
            className={`transition-all duration-300 rounded-full cursor-pointer ${index === current
                ? "bg-emerald-700 w-5 sm:w-8 h-1 sm:h-1.5"
                : "bg-emerald-900/30 w-1 sm:w-1.5 h-1 sm:h-1.5 hover:bg-emerald-900/50"
              }`}
            aria-label={`Go to slide ${index + 1}`}
          />
        ))}
      </div>

      {/* Preload all slides eagerly (without priority) so sliding never flashes white */}
      <div aria-hidden="true" className="hidden">
        {slides.map((s) => (
          <React.Fragment key={`preload-${s.id}`}>
            <Image src={s.desktopImage} alt="" width={1} height={1} loading="eager" sizes="100vw" />
            <Image src={s.mobileImage} alt="" width={1} height={1} loading="eager" sizes="100vw" />
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}


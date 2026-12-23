"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import type { LandingProduct } from "@/lib/products/getLandingProducts";

const STORAGE_KEY = "tulsi_bogo_pain_oil_end_v1";
const DURATION_MS = 24 * 60 * 60 * 1000;

function formatTime(ms: number) {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return {
    hours: String(hours).padStart(2, "0"),
    minutes: String(minutes).padStart(2, "0"),
    seconds: String(seconds).padStart(2, "0"),
  };
}

export default function BogoLiveBanner({
  product,
}: {
  product?: LandingProduct;
}) {
  const [remainingMs, setRemainingMs] = useState<number | null>(null);

  useEffect(() => {
    const getOrInitEndTime = () => {
      try {
        const stored = window.localStorage.getItem(STORAGE_KEY);
        const parsed = stored ? Number(stored) : NaN;
        if (!Number.isNaN(parsed) && parsed > Date.now()) {
          return parsed;
        }
        const nextEnd = Date.now() + DURATION_MS;
        window.localStorage.setItem(STORAGE_KEY, String(nextEnd));
        return nextEnd;
      } catch {
        return Date.now() + DURATION_MS;
      }
    };

    let endTime = getOrInitEndTime();

    const tick = () => {
      const diff = endTime - Date.now();
      if (diff <= 0) {
        endTime = Date.now() + DURATION_MS;
        try {
          window.localStorage.setItem(STORAGE_KEY, String(endTime));
        } catch {
          // ignore storage errors
        }
        setRemainingMs(DURATION_MS);
      } else {
        setRemainingMs(diff);
      }
    };

    tick();
    const interval = setInterval(tick, 1000);
    return () => clearInterval(interval);
  }, []);

  const { hours, minutes, seconds } = formatTime(remainingMs ?? DURATION_MS);
  const productImage = "/bogotwin.png";
  const productName = product?.name || "Ayur Shakti Pain Oil";
  const targetHref = product?.id ? `/product/${product.id}` : "/shop";

  return (
    <section
      aria-label="Buy 1 Get 1 Live Offer on Pain Oil"
      className="w-full py-5 sm:py-7 bg-[#fafdfb]"
    >
      <div
        className="w-full border-y border-[#7db73c]/30"
        style={{
          background:
            "linear-gradient(90deg, #f3f9ee 0%, #faf7e8 50%, #eef7e8 100%)",
        }}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-8 lg:px-12 py-6 sm:py-8 flex flex-col md:flex-row items-center justify-between gap-6 md:gap-8">
          {/* Left: Product Image + Info */}
          <div className="flex items-center gap-4 sm:gap-5 shrink-0">
            <Link
              href={targetHref}
              className="group relative flex items-center justify-center shrink-0"
            >
              <img
                src={productImage}
                alt={productName}
                className="h-44 sm:h-52 md:h-60 w-auto object-contain group-hover:scale-105 transition-transform duration-300"
              />
              <span className="absolute top-2 left-2 rounded-full bg-[#d4fc34] px-2.5 py-0.5 text-[10px] font-black uppercase text-[#0c392b] shadow-xs">
                1 + 1 Free
              </span>
            </Link>

            <div className="text-left space-y-1">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#7db73c]/15 px-2.5 py-0.5 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider text-[#4d7c1b]">
                <span className="relative flex size-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#7db73c] opacity-75" />
                  <span className="relative inline-flex rounded-full size-2 bg-[#7db73c]" />
                </span>
                Live Offer
              </span>
              <h3 className="text-base sm:text-lg md:text-xl font-black text-[#0c392b] leading-snug max-w-[210px]">
                {productName}
              </h3>
              <p className="text-xs sm:text-sm text-stone-600 font-medium">
                100% Ayurvedic Pain Relief
              </p>
            </div>
          </div>

          {/* Center: Bold BOGO Headline + Code + Shop Now */}
          <div className="flex flex-col items-center text-center space-y-2.5 sm:space-y-3">
            <span className="text-[11px] sm:text-xs font-extrabold uppercase tracking-[0.2em] text-[#4d7c1b]">
              Limited Time Offer
            </span>

            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
              <span className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-[#0c392b]">
                BUY 1 GET 1
              </span>
              <span className="rounded-xl bg-[#7db73c] px-3 py-1 text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white shadow-sm">
                FREE
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <span className="inline-flex items-center rounded-lg border-2 border-dashed border-[#7db73c] bg-white px-3.5 py-1.5 text-xs sm:text-sm font-black tracking-wider text-[#0c392b]">
                USE CODE: BOGO
              </span>
              <Link
                href={targetHref}
                className="inline-flex items-center gap-2 rounded-full bg-[#7db73c] hover:bg-[#72a635] px-6 py-2.5 text-xs sm:text-sm font-bold text-white shadow-md transition-all active:scale-95"
              >
                <span>Shop Now</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>

          {/* Right: BIG 24h Countdown Timer */}
          <div className="flex flex-col items-center md:items-end justify-center gap-2 shrink-0">
            <span className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-extrabold uppercase tracking-wider text-[#0c392b]">
              <Clock className="size-4 text-[#7db73c]" />
              Sale Ends In 24 Hours
            </span>

            <div
              className="flex items-center gap-2 sm:gap-2.5 font-mono tabular-nums"
              aria-live="off"
            >
              <div className="flex flex-col items-center justify-center rounded-2xl bg-white border-2 border-[#7db73c]/40 w-16 h-16 sm:w-20 sm:h-20 shadow-sm">
                <span className="text-2xl sm:text-3xl md:text-4xl font-black text-[#0c392b] leading-none">
                  {hours}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mt-1">
                  Hrs
                </span>
              </div>
              <span className="text-2xl sm:text-3xl font-black text-[#7db73c]">
                :
              </span>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-white border-2 border-[#7db73c]/40 w-16 h-16 sm:w-20 sm:h-20 shadow-sm">
                <span className="text-2xl sm:text-3xl md:text-4xl font-black text-[#0c392b] leading-none">
                  {minutes}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mt-1">
                  Min
                </span>
              </div>
              <span className="text-2xl sm:text-3xl font-black text-[#7db73c]">
                :
              </span>
              <div className="flex flex-col items-center justify-center rounded-2xl bg-white border-2 border-[#7db73c]/40 w-16 h-16 sm:w-20 sm:h-20 shadow-sm">
                <span className="text-2xl sm:text-3xl md:text-4xl font-black text-[#0c392b] leading-none">
                  {seconds}
                </span>
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-500 mt-1">
                  Sec
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

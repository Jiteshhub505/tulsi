"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import AutoPlayVideoCard from "./AutoPlayVideoCard";

export default function VideoReviewsCarousel({
  videos,
  forceCarousel = false,
}: {
  videos: string[];
  forceCarousel?: boolean;
}) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeUnmutedSrc, setActiveUnmutedSrc] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isInView, setIsInView] = useState(false);
  const userMutedRef = useRef(false);

  const isDesktopCarousel = forceCarousel || videos.length > 3;

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el || videos.length <= 1) return;
    const itemWidth = el.scrollWidth / videos.length;
    const idx = Math.min(
      videos.length - 1,
      Math.max(0, Math.round(el.scrollLeft / itemWidth))
    );
    setActiveIndex(idx);
    if (
      typeof window !== "undefined" &&
      window.innerWidth < 768 &&
      isInView &&
      !userMutedRef.current
    ) {
      setActiveUnmutedSrc(videos[idx] || null);
    }
  };

  const scrollToIndex = (idx: number) => {
    const el = scrollRef.current;
    if (!el) return;
    const clampedIdx = (idx + videos.length) % videos.length;
    const itemWidth = el.scrollWidth / videos.length;
    el.scrollTo({ left: clampedIdx * itemWidth, behavior: "smooth" });
    setActiveIndex(clampedIdx);
    if (isInView && !userMutedRef.current) {
      setActiveUnmutedSrc(videos[clampedIdx] || null);
    }
  };

  // Auto-unmute ONE video when user scrolls to the video section, and mute when scrolled away
  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === "undefined" || videos.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        setIsInView(visible);
        if (visible) {
          if (!userMutedRef.current) {
            setActiveUnmutedSrc((prev) => prev || videos[0]);
          }
        } else {
          setActiveUnmutedSrc(null);
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [videos]);

  // If browser blocked unmuted autoplay on scroll, unlock on first pointer tap anywhere while in view
  const handleAutoplayBlocked = useCallback(() => {
    setActiveUnmutedSrc(null);
    const unlock = () => {
      if (isInView && !userMutedRef.current) {
        setActiveUnmutedSrc(videos[activeIndex] || videos[0]);
      }
      window.removeEventListener("pointerdown", unlock);
    };
    window.addEventListener("pointerdown", unlock, { once: true });
  }, [isInView, videos, activeIndex]);

  // Auto-rotate every 4 seconds unless user clicked a video to watch/unmute
  useEffect(() => {
    if (videos.length <= 1 || activeUnmutedSrc !== null) return;

    const timer = setInterval(() => {
      if (typeof window !== "undefined" && !isDesktopCarousel && window.innerWidth >= 768) {
        return;
      }
      setActiveIndex((prev) => {
        const next = (prev + 1) % videos.length;
        const el = scrollRef.current;
        if (el) {
          const itemWidth = el.scrollWidth / videos.length;
          el.scrollTo({ left: next * itemWidth, behavior: "smooth" });
        }
        return next;
      });
    }, 4000);

    return () => clearInterval(timer);
  }, [videos.length, activeUnmutedSrc, isDesktopCarousel]);

  return (
    <div ref={wrapperRef} className="relative max-w-5xl mx-auto">
      {/* Desktop Prev/Next Arrows when carousel mode is active */}
      {isDesktopCarousel && videos.length > 3 && (
        <>
          <button
            type="button"
            aria-label="Previous video"
            onClick={() => scrollToIndex(activeIndex - 1)}
            className="hidden md:flex items-center justify-center absolute -left-3 lg:-left-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-stone-200 shadow-md text-stone-800 cursor-pointer transition hover:scale-105 active:scale-95"
          >
            <ChevronLeft className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Next video"
            onClick={() => scrollToIndex(activeIndex + 1)}
            className="hidden md:flex items-center justify-center absolute -right-3 lg:-right-5 top-1/2 -translate-y-1/2 z-20 w-10 h-10 rounded-full bg-white/95 hover:bg-white border border-stone-200 shadow-md text-stone-800 cursor-pointer transition hover:scale-105 active:scale-95"
          >
            <ChevronRight className="size-5" />
          </button>
        </>
      )}

      {/* Horizontal Carousel (mobile always; desktop when >3 videos or forceCarousel) */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className={`flex gap-4 md:gap-5 overflow-x-auto snap-x snap-mandatory scroll-smooth pb-2 -mx-4 px-6 md:mx-0 md:px-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ${
          isDesktopCarousel
            ? ""
            : `md:grid md:gap-6 md:overflow-visible md:pb-0 md:px-0 md:justify-items-center ${
                videos.length === 3
                  ? "md:grid-cols-3 md:max-w-5xl md:mx-auto"
                  : "md:grid-cols-2 md:max-w-2xl md:mx-auto"
              }`
        }`}
      >
        {videos.map((src, idx) => (
          <div
            key={src}
            className={
              isDesktopCarousel
                ? "w-[76vw] max-w-[300px] md:w-[calc((100%-2.5rem)/3)] md:max-w-none shrink-0 snap-center md:snap-start"
                : "w-[76vw] max-w-[300px] shrink-0 snap-center md:w-full md:max-w-[320px]"
            }
          >
            <AutoPlayVideoCard
              src={src}
              isMuted={activeUnmutedSrc !== src}
              onAutoplayBlocked={handleAutoplayBlocked}
              onEnded={() => {
                if (videos.length <= 1) return;
                const nextIdx = (idx + 1) % videos.length;
                scrollToIndex(nextIdx);
                if (isInView && !userMutedRef.current) {
                  setActiveUnmutedSrc(videos[nextIdx]);
                }
              }}
              onToggleMute={() => {
                const willUnmute = activeUnmutedSrc !== src;
                userMutedRef.current = !willUnmute;
                setActiveUnmutedSrc(willUnmute ? src : null);
                if (willUnmute) {
                  scrollToIndex(idx);
                }
              }}
            />
          </div>
        ))}
      </div>

      {/* Pagination dots */}
      {videos.length > 1 && (
        <div
          className={`flex justify-center items-center gap-1.5 mt-4 ${
            isDesktopCarousel ? "" : "md:hidden"
          }`}
        >
          {videos.map((src, idx) => (
            <button
              key={src}
              type="button"
              aria-label={`Go to video ${idx + 1}`}
              onClick={() => scrollToIndex(idx)}
              className={`h-1.5 rounded-full transition-all cursor-pointer ${
                activeIndex === idx
                  ? "w-5 bg-emerald-700"
                  : "w-1.5 bg-stone-300"
              }`}
            />
          ))}
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import AutoPlayVideoCard from "./AutoPlayVideoCard";

export default function VideoReviewsCarousel({ videos }: { videos: string[] }) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeUnmutedSrc, setActiveUnmutedSrc] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [isInView, setIsInView] = useState(false);
  const userMutedRef = useRef(false);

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
    const itemWidth = el.scrollWidth / videos.length;
    el.scrollTo({ left: idx * itemWidth, behavior: "smooth" });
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

  // Auto-rotate every 4 seconds on mobile unless user clicked a video to watch/unmute
  useEffect(() => {
    if (videos.length <= 1 || activeUnmutedSrc !== null) return;

    const timer = setInterval(() => {
      if (typeof window !== "undefined" && window.innerWidth >= 768) return;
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
  }, [videos.length, activeUnmutedSrc]);

  return (
    <div ref={wrapperRef}>
      {/* Mobile: Horizontal finger-swipeable carousel | Desktop: Clean grid */}
      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className={`flex md:grid gap-4 md:gap-6 overflow-x-auto md:overflow-visible snap-x snap-mandatory scroll-smooth pb-2 md:pb-0 -mx-4 px-6 md:mx-0 md:px-0 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:justify-items-center ${
          videos.length === 3
            ? "md:grid-cols-3 md:max-w-5xl md:mx-auto"
            : "md:grid-cols-2 md:max-w-2xl md:mx-auto"
        }`}
      >
        {videos.map((src, idx) => (
          <div
            key={src}
            className="w-[76vw] max-w-[300px] shrink-0 snap-center md:w-full md:max-w-[320px]"
          >
            <AutoPlayVideoCard
              src={src}
              isMuted={activeUnmutedSrc !== src}
              onAutoplayBlocked={handleAutoplayBlocked}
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

      {/* Mobile pagination dots */}
      {videos.length > 1 && (
        <div className="flex md:hidden justify-center items-center gap-1.5 mt-3">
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

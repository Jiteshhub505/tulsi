"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

interface AutoPlayVideoCardProps {
  src: string;
  isMuted?: boolean;
  onToggleMute?: () => void;
}

export default function AutoPlayVideoCard({
  src,
  isMuted: controlledMuted,
  onToggleMute,
}: AutoPlayVideoCardProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [internalMuted, setInternalMuted] = useState(true);
  const [shouldLoad, setShouldLoad] = useState(false);

  const isMuted = controlledMuted !== undefined ? controlledMuted : internalMuted;

  // Lazy-load video only when scrolled near viewport so initial images load fast
  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "250px" }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Sync muted state with the DOM video element
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = isMuted;
      if (!isMuted) {
        videoRef.current.currentTime = 0;
        videoRef.current.play().catch(() => {});
      }
    }
  }, [isMuted]);

  const handleToggle = () => {
    if (onToggleMute) {
      onToggleMute();
    } else {
      setInternalMuted((prev) => !prev);
    }
  };

  return (
    <div
      ref={containerRef}
      onClick={handleToggle}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          handleToggle();
        }
      }}
      aria-label={isMuted ? "Unmute video" : "Mute video"}
      className="relative w-full aspect-9/16 rounded-2xl overflow-hidden bg-stone-900 shadow-sm cursor-pointer group select-none"
    >
      {shouldLoad && (
        <video
          ref={videoRef}
          src={src}
          autoPlay
          loop
          muted={isMuted}
          playsInline
          preload="metadata"
          className="w-full h-full object-cover"
        />
      )}
      <span className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center transition-transform group-hover:scale-110">
        {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
      </span>
    </div>
  );
}

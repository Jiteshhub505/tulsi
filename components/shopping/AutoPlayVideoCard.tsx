"use client";

import React, { useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export default function AutoPlayVideoCard({ src }: { src: string }) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isMuted, setIsMuted] = useState(true);

  const toggleMute = () => {
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    if (videoRef.current) {
      videoRef.current.muted = nextMuted;
      if (!nextMuted) {
        videoRef.current.play().catch(() => {});
      }
    }
  };

  return (
    <div
      onClick={toggleMute}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          toggleMute();
        }
      }}
      aria-label={isMuted ? "Unmute video" : "Mute video"}
      className="relative w-full aspect-9/16 rounded-2xl overflow-hidden shadow-sm cursor-pointer group select-none"
    >
      <video
        ref={videoRef}
        src={src}
        autoPlay
        loop
        muted={isMuted}
        playsInline
        className="w-full h-full object-cover"
      />
      <span className="absolute bottom-3 right-3 w-8 h-8 rounded-full bg-black/55 backdrop-blur-xs text-white flex items-center justify-center transition-transform group-hover:scale-110">
        {isMuted ? <VolumeX size={15} /> : <Volume2 size={15} />}
      </span>
    </div>
  );
}

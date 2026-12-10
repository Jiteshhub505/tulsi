"use client";

import React from "react";
import VideoReviewsCarousel from "../shopping/VideoReviewsCarousel";

export default function HeroFIlterProducts() {
  return (
    <section className="w-full py-8 sm:py-12 md:py-16 bg-stone-50/50 px-3 sm:px-6 md:px-12 lg:px-16 border-t border-stone-200/60 overflow-hidden">
      <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto">
        <VideoReviewsCarousel
          videos={["/oil1.mp4", "/liver1.mp4", "/kidney1.mp4"]}
        />
      </div>
    </section>
  );
}

"use client";

import React from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import axios from "axios";

const ITEMS = [
  "BUY 1 GET 1 FREE — PAIN OIL",
  "CODE: BOGO",
  "EXTRA 5% OFF ON PREPAID ORDERS",
];

export default function BogoTopMarquee() {
  const { data: painOilHref = "/shop" } = useQuery({
    queryKey: ["all-products"],
    queryFn: async () => {
      const response = await axios.get("/api/getproduct/all");
      return response.data?.success ? response.data.products : [];
    },
    select: (allProducts: any[]) => {
      const painOil = (allProducts || []).find((p: any) => {
        const text = `${p?.name ?? ""} ${p?.title ?? ""}`.toLowerCase();
        return text.includes("pain") || text.includes("oil");
      });
      const id = painOil?.id || painOil?._id;
      return id ? `/shop/${id}` : "/shop";
    },
    staleTime: 5 * 60 * 1000,
  });

  return (
    <div
      aria-label="Buy 1 Get 1 Free on Pain Oil - Use Code BOGO"
      className="w-full bg-[#0c392b] border-b border-emerald-800/60 px-2.5 sm:px-5 py-1 flex items-center justify-between gap-2.5"
    >
      <style>{`
        @keyframes bogo-top-marquee {
          0% { transform: translateX(0%); }
          100% { transform: translateX(-50%); }
        }
        .animate-bogo-top-marquee {
          display: flex;
          width: max-content;
          animation: bogo-top-marquee 12s linear infinite;
        }
        .animate-bogo-top-marquee:hover {
          animation-play-state: paused;
        }
      `}</style>

      {/* Minimal scrolling marquee */}
      <div className="flex-1 min-w-0 overflow-hidden select-none">
        <div className="animate-bogo-top-marquee">
          {[0, 1].map((loop) => (
            <div
              key={loop}
              aria-hidden={loop === 1}
              className="flex gap-3 text-[11px] sm:text-xs font-extrabold tracking-[0.1em] text-white uppercase items-center pr-3"
            >
              {ITEMS.map((item, i) => (
                <span key={`${loop}-a-${i}`} className="flex items-center gap-3 whitespace-nowrap">
                  <span className={i === 1 ? "text-[#d4fc34]" : ""}>{item}</span>
                  <span className="inline-block size-1 rounded-full bg-[#d4fc34]" />
                </span>
              ))}
              {ITEMS.map((item, i) => (
                <span key={`${loop}-b-${i}`} className="flex items-center gap-3 whitespace-nowrap">
                  <span className={i === 1 ? "text-[#d4fc34]" : ""}>{item}</span>
                  <span className="inline-block size-1 rounded-full bg-[#d4fc34]" />
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>

      {/* Pinned Grab Offer button */}
      <Link
        href={painOilHref}
        className="shrink-0 inline-flex items-center gap-1 rounded-full bg-[#d4fc34] hover:bg-[#c6ef24] px-3 sm:px-3.5 py-1 text-[10px] sm:text-xs font-black uppercase tracking-wide text-[#0c392b] shadow-xs transition-all active:scale-95"
      >
        <span>Grab Offer</span>
        <ArrowRight className="size-3" />
      </Link>
    </div>
  );
}

"use client";

import React, { useState, useMemo } from "react";
import Image from "next/image";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import axios from "axios";
import toast from "react-hot-toast";
import {
  Star,
  Search,
  ChevronDown,
  BadgeCheck,
  X,
  PenLine,
  ThumbsUp,
  SlidersHorizontal,
} from "lucide-react";
import { format } from "date-fns";
import { useLanguage } from "@/context/language-context";
import {
  trackFormStart,
  trackFormSubmit,
  trackFormError,
  trackSearch,
  trackDropdownSelect,
} from "@/lib/gtm";

interface Review {
  _id: string;
  productId: string;
  userName: string;
  userAvatar?: string | null;
  rating: number;
  comment: string;
  location?: string;
  verifiedPurchase?: boolean;
  criteria?: {
    accuracy?: number;
    quality?: number;
    value?: number;
    packaging?: number;
    delivery?: number;
  };
  createdAt: string | Date;
}

interface ReviewStats {
  totalRatings: number;
  averageRating: number;
  ratingCounts: { [key: number]: number };
  ratingPercentages: { [key: number]: number };
  criteriaAverages: {
    accuracy: number;
    quality: number;
    value: number;
    packaging: number;
    delivery: number;
  };
}

export default function ProductReviews({
  productId,
  productName,
}: {
  productId: string;
  productName: string;
}) {
  const { t } = useLanguage();
  const queryClient = useQueryClient();

  // Search & Filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [sortBy, setSortBy] = useState<"recent" | "highest" | "lowest">("highest");
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [starFilter, setStarFilter] = useState<number | null>(null);
  const [helpfulVotes, setHelpfulVotes] = useState<Record<string, boolean>>({});
  const INITIAL_SHOW = 9;

  // Form state
  const [authorName, setAuthorName] = useState("");
  const [authorLocation, setAuthorLocation] = useState("");
  const [newRating, setNewRating] = useState(5);
  const [newComment, setNewComment] = useState("");
  const [criteriaRatings, setCriteriaRatings] = useState({
    accuracy: 5,
    quality: 5,
    value: 5,
    packaging: 5,
    delivery: 5,
  });

  // Query reviews from DB
  const { data, isLoading } = useQuery<{
    success: boolean;
    reviews: Review[];
    stats: ReviewStats;
  }>({
    queryKey: ["product-reviews", productId, sortBy],
    queryFn: async () => {
      const res = await axios.get(
        `/api/reviews?productId=${encodeURIComponent(productId)}&sort=${sortBy}`
      );
      return res.data;
    },
    staleTime: 60 * 1000,
  });

  const reviews = data?.reviews || [];
  const stats = data?.stats;

  // Filter reviews client-side for ultra-fast instant search & star filtering
  const filteredReviews = useMemo(() => {
    let list = reviews;
    if (starFilter !== null) {
      list = list.filter((r) => Math.round(r.rating) === starFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      list = list.filter(
        (r) =>
          r.userName?.toLowerCase().includes(q) ||
          r.comment?.toLowerCase().includes(q) ||
          r.location?.toLowerCase().includes(q)
      );
    }
    return list;
  }, [reviews, searchQuery, starFilter]);

  // Submit new review mutation
  const submitMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        productId,
        userName: authorName.trim(),
        location: authorLocation.trim(),
        rating: newRating,
        comment: newComment.trim(),
        criteria: criteriaRatings,
      };
      const res = await axios.post("/api/reviews", payload);
      return res.data;
    },
    onSuccess: () => {
      trackFormSubmit({
        form_name: "product_review",
        is_success: true,
        rating: newRating,
      });
      toast.success(t("Thank you! Your review has been submitted."));
      setIsWriteModalOpen(false);
      setAuthorName("");
      setAuthorLocation("");
      setNewComment("");
      setNewRating(5);
      queryClient.invalidateQueries({ queryKey: ["product-reviews", productId] });
    },
    onError: (err: any) => {
      const errMsg = err.response?.data?.message || t("Failed to submit review");
      trackFormSubmit({
        form_name: "product_review",
        is_success: false,
        error_message: errMsg,
      });
      toast.error(errMsg);
    },
  });

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!authorName.trim() || !newComment.trim()) {
      trackFormError({
        form_name: "product_review",
        field_name: "author_name_or_comment",
        error_message: "Please fill in your name and review.",
      });
      toast.error(t("Please fill in your name and review."));
      return;
    }
    submitMutation.mutate();
  };

  const avgScore = stats?.averageRating ?? 4.8;
  const totalCount = stats?.totalRatings ?? reviews.length;

  return (
    <section className="py-10 px-4 sm:px-6 max-w-6xl mx-auto">
      {/* Centered Heading */}
      <h2 className="text-2xl sm:text-3xl font-black text-center text-stone-900 tracking-tight mb-6">
        {t("Customer Reviews")}
      </h2>

      {/* Top Row: Stars + Based on X Ratings (left) & WRITE A REVIEW (right) */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-lg font-black text-stone-900">
              {avgScore.toFixed(1)}
            </span>
            <div className="flex items-center gap-0.5">
              {[...Array(5)].map((_, i) => (
                <Star
                  key={i}
                  size={16}
                  className={
                    i < Math.floor(avgScore)
                      ? "fill-amber-400 text-amber-400"
                      : i < avgScore
                      ? "fill-amber-400 text-amber-400 opacity-70"
                      : "text-stone-300"
                  }
                />
              ))}
            </div>
          </div>
          <p className="text-xs text-stone-600 font-medium">
            {t("Based on")} {totalCount} {t("Ratings")}
          </p>
        </div>

        <button
          onClick={() => {
            trackFormStart({
              form_name: "product_review",
              form_location: "product_page_reviews",
            });
            setIsWriteModalOpen(true);
          }}
          className="border border-stone-900 text-stone-900 hover:bg-stone-900 hover:text-white font-bold px-5 py-2 text-xs uppercase tracking-wider transition-colors cursor-pointer"
        >
          {t("WRITE A REVIEW")}
        </button>
      </div>

      {/* Full-Width 5★ to 1★ Histogram Bars */}
      <div className="space-y-1.5 mb-5">
        {[5, 4, 3, 2, 1].map((starNum) => {
          const percentage = stats?.ratingPercentages?.[starNum] ?? 0;
          const count = stats?.ratingCounts?.[starNum] ?? 0;
          const isActive = starFilter === starNum;
          return (
            <button
              key={starNum}
              type="button"
              onClick={() => {
                setStarFilter(isActive ? null : starNum);
                setShowAll(false);
              }}
              className={`w-full flex items-center gap-3 py-0.5 px-1 rounded transition cursor-pointer ${
                isActive ? "bg-amber-50/80 ring-1 ring-amber-300" : "hover:bg-stone-50"
              }`}
            >
              {/* 5 small stars */}
              <div className="flex items-center gap-0.5 shrink-0">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    size={12}
                    className={
                      i < starNum
                        ? "fill-amber-400 text-amber-400"
                        : "text-stone-300"
                    }
                  />
                ))}
              </div>

              {/* Full-width bar */}
              <div className="flex-1 h-2.5 bg-stone-100 rounded-xs overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-500"
                  style={{ width: `${percentage}%` }}
                />
              </div>

              {/* Percentage + Count */}
              <span className="w-16 text-right text-xs text-stone-600 tabular-nums shrink-0 whitespace-nowrap">
                {percentage}% ({count})
              </span>
            </button>
          );
        })}
      </div>

      {/* Right-aligned Sort Dropdown (plus active star filter reset if selected) */}
      <div className="flex items-center justify-between gap-3 mb-5">
        <div>
          {starFilter !== null && (
            <button
              type="button"
              onClick={() => setStarFilter(null)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-800 bg-emerald-50 px-3 py-1.5 rounded cursor-pointer hover:bg-emerald-100"
            >
              <span>
                {starFilter} ★ ({filteredReviews.length})
              </span>
              <X size={12} />
            </button>
          )}
        </div>

        <div className="relative inline-block text-left">
          <select
            value={sortBy}
            onChange={(e) => {
              trackDropdownSelect({
                dropdown_name: "reviews_sort",
                selected_value: e.target.value,
                location: "reviews_section",
              });
              setSortBy(e.target.value as any);
            }}
            className="appearance-none bg-emerald-700 hover:bg-emerald-800 text-white text-[11px] font-bold uppercase tracking-wider rounded pl-4 pr-8 py-2 focus:outline-hidden cursor-pointer transition-colors"
          >
            <option value="recent">{t("MOST RECENT")}</option>
            <option value="highest">{t("HIGHEST RATING")}</option>
            <option value="lowest">{t("LOWEST RATING")}</option>
          </select>
          <ChevronDown
            size={13}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-white"
          />
        </div>
      </div>

      {/* ============================================================== */}
      {/* 3-COLUMN SIMPLE REVIEW BOXES                                   */}
      {/* ============================================================== */}
      {isLoading ? (
        <div className="py-12 flex justify-center items-center">
          <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-emerald-700" />
        </div>
      ) : filteredReviews.length === 0 ? (
        <div className="text-center py-12 border border-dashed border-stone-200 rounded-lg p-8">
          <p className="text-stone-500 text-sm font-medium">
            {starFilter !== null
              ? t("No reviews for this star rating.")
              : t("No reviews yet for this product. Be the first to review!")}
          </p>
          {starFilter !== null && (
            <button
              onClick={() => setStarFilter(null)}
              className="mt-3 text-xs text-emerald-700 font-bold hover:underline cursor-pointer"
            >
              {t("Show All Reviews")}
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {(showAll ? filteredReviews : filteredReviews.slice(0, INITIAL_SHOW)).map((rev) => {
              let formattedDate = "";
              try {
                formattedDate = format(new Date(rev.createdAt), "dd/MM/yyyy");
              } catch {
                formattedDate = "Recently";
              }

              return (
                <article
                  key={rev._id}
                  className="bg-white border border-stone-200 rounded-md p-4 flex flex-col gap-1.5"
                >
                  {/* Author Name + Location */}
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-stone-900 text-sm truncate">
                      {rev.userName}
                    </span>
                    {rev.location && (
                      <span className="text-[11px] text-stone-400 shrink-0">
                        {rev.location}
                      </span>
                    )}
                  </div>

                  {/* Date */}
                  <div className="text-[11px] text-stone-400">
                    {formattedDate}
                  </div>

                  {/* 5 Stars */}
                  <div className="flex items-center gap-0.5 py-0.5">
                    {[...Array(5)].map((_, i) => (
                      <Star
                        key={i}
                        size={13}
                        className={
                          i < rev.rating
                            ? "fill-amber-400 text-amber-400"
                            : "text-stone-300"
                        }
                      />
                    ))}
                  </div>

                  {/* Review Comment */}
                  <p className="text-xs sm:text-[13px] text-stone-700 leading-relaxed pt-0.5">
                    {rev.comment}
                  </p>
                </article>
              );
            })}
          </div>

          {/* Show More / Show Less button */}
          {filteredReviews.length > INITIAL_SHOW && (
            <div className="text-center pt-7">
              <button
                onClick={() => setShowAll(!showAll)}
                className="inline-flex items-center gap-2 px-6 py-2 rounded border border-stone-800 bg-white hover:bg-stone-900 hover:text-white text-stone-900 font-bold text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                <span>
                  {showAll
                    ? t("Show Less")
                    : `${t("Load More Reviews")} (${filteredReviews.length - INITIAL_SHOW})`}
                </span>
                <ChevronDown
                  className={`size-3.5 transition-transform duration-300 ${
                    showAll ? "rotate-180" : ""
                  }`}
                />
              </button>
            </div>
          )}
        </>
      )}

      {/* ============================================================== */}
      {/* WRITE A REVIEW MODAL                                          */}
      {/* ============================================================== */}
      {isWriteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl border border-stone-200 space-y-5 relative max-h-[90vh] overflow-y-auto">
            <button
              onClick={() => setIsWriteModalOpen(false)}
              className="absolute right-5 top-5 p-1.5 rounded-full text-stone-400 hover:text-stone-700 hover:bg-stone-100 transition"
            >
              <X size={18} />
            </button>

            <div>
              <h3 className="text-xl font-black text-stone-900">
                {t("Write a Review")}
              </h3>
              <p className="text-xs text-stone-500 mt-1">
                {t("Share your experience with")} <strong className="text-stone-800">{productName}</strong>
              </p>
            </div>

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {/* Star Rating Select */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                  {t("Overall Rating")}
                </label>
                <div className="flex items-center gap-1.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      type="button"
                      key={star}
                      onClick={() => setNewRating(star)}
                      className="p-1 hover:scale-110 transition-transform cursor-pointer"
                    >
                      <Star
                        size={28}
                        className={
                          star <= newRating
                            ? "fill-amber-500 text-amber-500"
                            : "text-stone-300"
                        }
                      />
                    </button>
                  ))}
                  <span className="font-bold text-sm text-stone-800 ml-2">
                    {newRating}.0 / 5.0
                  </span>
                </div>
              </div>

              {/* Name & Location */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                    {t("Your Name")} *
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Rahul Sharma"
                    value={authorName}
                    onChange={(e) => setAuthorName(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm focus:border-emerald-600 focus:outline-hidden"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                    {t("Location")}
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Mumbai, MH"
                    value={authorLocation}
                    onChange={(e) => setAuthorLocation(e.target.value)}
                    className="w-full border border-stone-300 rounded-xl px-3.5 py-2.5 text-xs sm:text-sm focus:border-emerald-600 focus:outline-hidden"
                  />
                </div>
              </div>

              {/* Review Comment */}
              <div className="space-y-1">
                <label className="text-xs font-bold text-stone-700 uppercase tracking-wider">
                  {t("Your Experience / Review")} *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder={t("Tell other buyers how this product helped your health, how it tastes, packaging, etc...")}
                  value={newComment}
                  onChange={(e) => setNewComment(e.target.value)}
                  className="w-full border border-stone-300 rounded-xl p-3 text-xs sm:text-sm focus:border-emerald-600 focus:outline-hidden"
                />
              </div>

              {/* Criteria Ratings */}
              <div className="p-3.5 bg-stone-50 rounded-2xl border border-stone-200/80 space-y-2">
                <span className="text-[11px] font-bold text-stone-600 uppercase tracking-wider">
                  {t("Quick Scores (1 - 5)")}
                </span>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-xs">
                  {[
                    { key: "quality", label: t("Quality") },
                    { key: "value", label: t("Value") },
                    { key: "packaging", label: t("Packaging") },
                    { key: "delivery", label: t("Delivery") },
                    { key: "accuracy", label: t("Matches Images") },
                  ].map((crit) => (
                    <div key={crit.key} className="flex items-center justify-between bg-white px-2.5 py-1.5 rounded-lg border border-stone-200">
                      <span className="text-stone-600 font-medium text-[11px]">{crit.label}</span>
                      <select
                        value={(criteriaRatings as any)[crit.key]}
                        onChange={(e) =>
                          setCriteriaRatings({
                            ...criteriaRatings,
                            [crit.key]: Number(e.target.value),
                          })
                        }
                        className="font-bold text-emerald-800 bg-transparent cursor-pointer focus:outline-hidden text-xs"
                      >
                        <option value={5}>5★</option>
                        <option value={4}>4★</option>
                        <option value={3}>3★</option>
                        <option value={2}>2★</option>
                        <option value={1}>1★</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Submit Buttons */}
              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setIsWriteModalOpen(false)}
                  className="px-5 py-2.5 rounded-full border border-stone-300 text-stone-700 text-xs sm:text-sm font-semibold hover:bg-stone-50 cursor-pointer"
                >
                  {t("Cancel")}
                </button>
                <button
                  type="submit"
                  disabled={submitMutation.isPending}
                  className="px-6 py-2.5 rounded-full bg-emerald-700 hover:bg-emerald-800 text-white text-xs sm:text-sm font-bold shadow-md cursor-pointer disabled:opacity-50"
                >
                  {submitMutation.isPending ? t("Submitting...") : t("Submit Review")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}

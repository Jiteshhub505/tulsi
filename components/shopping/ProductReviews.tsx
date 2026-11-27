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
  const [sortBy, setSortBy] = useState<"recent" | "highest" | "lowest">("recent");
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const INITIAL_SHOW = 4;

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

  // Filter reviews client-side for ultra-fast instant search typing
  const filteredReviews = useMemo(() => {
    if (!searchQuery.trim()) return reviews;
    const q = searchQuery.toLowerCase();
    return reviews.filter(
      (r) =>
        r.userName?.toLowerCase().includes(q) ||
        r.comment?.toLowerCase().includes(q) ||
        r.location?.toLowerCase().includes(q)
    );
  }, [reviews, searchQuery]);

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
    <section className="py-12 px-4 sm:px-6 max-w-7xl mx-auto">
      {/* Container matching screenshot */}
      <div className="bg-white rounded-3xl border border-stone-200 shadow-xl overflow-hidden p-6 sm:p-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
          {/* ============================================================== */}
          {/* LEFT COLUMN: RATING & REVIEWS BREAKDOWN                       */}
          {/* ============================================================== */}
          <div className="lg:col-span-4 lg:border-r lg:border-stone-200 lg:pr-10 space-y-7">
            <div className="flex items-center justify-between">
              <h2 className="text-xl sm:text-2xl font-black text-stone-900 tracking-tight">
                {t("Rating & Reviews")}
              </h2>
            </div>

            {/* Big Score Header */}
            <div className="space-y-1.5">
              <div className="text-5xl sm:text-6xl font-black text-stone-950 tracking-tight">
                {avgScore.toFixed(1)}
              </div>
              <div className="flex items-center gap-1 text-amber-500">
                {[...Array(5)].map((_, i) => (
                  <Star
                    key={i}
                    size={18}
                    className={
                      i < Math.floor(avgScore)
                        ? "fill-amber-500 text-amber-500"
                        : i < avgScore
                        ? "fill-amber-500 text-amber-500 opacity-70"
                        : "text-stone-300"
                    }
                  />
                ))}
              </div>
              <div className="text-xs sm:text-sm text-stone-500 font-semibold pt-1">
                {totalCount} {t("Ratings")}
              </div>
            </div>

            {/* Star Distribution Histogram */}
            <div className="space-y-2.5 pt-2">
              {[5, 4, 3, 2, 1].map((starNum) => {
                const percentage = stats?.ratingPercentages?.[starNum] ?? 0;
                return (
                  <div key={starNum} className="flex items-center gap-3 text-xs sm:text-sm">
                    <span className="w-2.5 font-bold text-stone-800">{starNum}</span>
                    <div className="flex-1 h-2 bg-stone-100 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-stone-900 rounded-full transition-all duration-500"
                        style={{ width: `${percentage}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Detailed Criteria Breakdown (Matching screenshot exactly) */}
            <div className="pt-4 border-t border-stone-200 space-y-3">
              {[
                { label: t("According to the picture"), score: stats?.criteriaAverages.accuracy ?? 5.0 },
                { label: t("Product quality"), score: stats?.criteriaAverages.quality ?? 4.8 },
                { label: t("Price match"), score: stats?.criteriaAverages.value ?? 4.9 },
                { label: t("Safe packaging"), score: stats?.criteriaAverages.packaging ?? 5.0 },
                { label: t("Fast delivery"), score: stats?.criteriaAverages.delivery ?? 4.7 },
              ].map((item, idx) => (
                <div key={idx} className="flex items-center justify-between text-xs sm:text-sm">
                  <span className="text-stone-500 font-medium">{item.label}</span>
                  <div className="flex items-center gap-1.5">
                    <div className="flex text-amber-500">
                      {[...Array(5)].map((_, s) => (
                        <Star key={s} size={12} className="fill-amber-500 text-amber-500" />
                      ))}
                    </div>
                    <span className="font-bold text-stone-800 min-w-[24px] text-right">
                      {item.score.toFixed(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Write a Review Button */}
            <div className="pt-3">
              <button
                onClick={() => {
                  trackFormStart({
                    form_name: "product_review",
                    form_location: "product_page_reviews",
                  });
                  setIsWriteModalOpen(true);
                }}
                className="w-full inline-flex items-center justify-center gap-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 px-6 rounded-full text-xs sm:text-sm shadow-md transition-all duration-300 active:scale-95 cursor-pointer"
              >
                <PenLine size={15} />
                <span>{t("Write a Review")}</span>
              </button>
            </div>
          </div>

          {/* ============================================================== */}
          {/* RIGHT COLUMN: SEARCH, SORT & REVIEWS LIST                     */}
          {/* ============================================================== */}
          <div className="lg:col-span-8 flex flex-col space-y-6">
            {/* Top Bar: Review Count + Sort Dropdown */}
            <div className="flex items-center justify-between pb-2 border-b border-stone-100">
              <h3 className="text-lg sm:text-xl font-black text-stone-950">
                {reviews.length} {t("reviews")}
              </h3>

              {/* Sort Selector */}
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
                  className="appearance-none bg-stone-50 border border-stone-200 text-stone-800 text-xs sm:text-sm font-semibold rounded-xl pl-3.5 pr-8 py-2 focus:outline-hidden focus:border-emerald-600 cursor-pointer shadow-2xs"
                >
                  <option value="recent">{t("Most Recent")}</option>
                  <option value="highest">{t("Highest Rating")}</option>
                  <option value="lowest">{t("Lowest Rating")}</option>
                </select>
                <ChevronDown
                  size={14}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-stone-500"
                />
              </div>
            </div>

            {/* Search Input matching screenshot */}
            <div className="relative">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-stone-400"
              />
              <input
                type="text"
                placeholder={t("Search reviews")}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2.5 bg-stone-50 border border-stone-200 rounded-xl text-xs sm:text-sm text-stone-900 placeholder:text-stone-400 focus:outline-hidden focus:border-emerald-600 transition"
              />
              {searchQuery && (
                <button
                  onClick={() => setSearchQuery("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600"
                >
                  <X size={14} />
                </button>
              )}
            </div>

            {/* Reviews 2-column card grid */}
            {isLoading ? (
              <div className="py-12 flex justify-center items-center">
                <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-emerald-700" />
              </div>
            ) : filteredReviews.length === 0 ? (
              <div className="text-center py-12 border border-dashed border-stone-200 rounded-2xl p-8">
                <p className="text-stone-500 text-sm font-medium">
                  {searchQuery
                    ? t("No reviews matching your search.")
                    : t("No reviews yet for this product. Be the first to review!")}
                </p>
                {searchQuery && (
                  <button
                    onClick={() => setSearchQuery("")}
                    className="mt-3 text-xs text-emerald-700 font-bold hover:underline"
                  >
                    {t("Clear Search")}
                  </button>
                )}
              </div>
            ) : (
              <>
                {/* 2-column grid on desktop */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {(showAll ? filteredReviews : filteredReviews.slice(0, INITIAL_SHOW)).map((rev) => {
                    const initials = (rev.userName || "U")
                      .split(" ")
                      .map((n) => n[0])
                      .join("")
                      .slice(0, 2)
                      .toUpperCase();

                    let formattedDate = "";
                    try {
                      formattedDate = format(new Date(rev.createdAt), "dd MMM yyyy");
                    } catch {
                      formattedDate = "Recently";
                    }

                    return (
                      <div
                        key={rev._id}
                        className="bg-stone-50 border border-stone-200 rounded-2xl p-4 sm:p-5 flex flex-col gap-3"
                      >
                        {/* Author row */}
                        <div className="flex items-center gap-3">
                          {rev.userAvatar ? (
                            <div className="relative w-9 h-9 rounded-full overflow-hidden shrink-0 border border-stone-200">
                              <Image
                                src={rev.userAvatar}
                                alt={rev.userName}
                                fill
                                sizes="36px"
                                className="object-cover"
                              />
                            </div>
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold flex items-center justify-center text-xs shrink-0">
                              {initials}
                            </div>
                          )}
                          <div className="flex-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-stone-900 text-sm truncate">
                                {rev.userName}
                              </span>
                              {rev.verifiedPurchase && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-200/50 shrink-0">
                                  <BadgeCheck size={11} />
                                  {t("Verified Buyer")}
                                </span>
                              )}
                            </div>
                            {rev.location && (
                              <span className="text-[11px] text-stone-400">{rev.location}</span>
                            )}
                          </div>
                        </div>

                        {/* Stars + date */}
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-1.5">
                            <div className="flex">
                              {[...Array(5)].map((_, i) => (
                                <Star
                                  key={i}
                                  size={13}
                                  className={
                                    i < rev.rating
                                      ? "fill-amber-500 text-amber-500"
                                      : "text-stone-300"
                                  }
                                />
                              ))}
                            </div>
                            <span className="font-bold text-xs text-stone-800">
                              {rev.rating.toFixed(1)}
                            </span>
                          </div>
                          <span className="text-[11px] text-stone-400 font-medium">{formattedDate}</span>
                        </div>

                        {/* Comment */}
                        <p className="text-xs sm:text-sm text-stone-700 leading-relaxed border-t border-stone-200 pt-3">
                          {rev.comment}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Show More / Show Less button */}
                {filteredReviews.length > INITIAL_SHOW && (
                  <div className="text-center pt-4">
                    <button
                      onClick={() => setShowAll(!showAll)}
                      className="inline-flex items-center gap-2 px-7 py-2.5 rounded-full border border-stone-300 bg-white hover:bg-stone-50 text-stone-800 font-bold text-xs sm:text-sm shadow-xs transition-all cursor-pointer active:scale-95"
                    >
                      <span>
                        {showAll
                          ? t("Show Less Reviews")
                          : `${t("Show More Reviews")} (${filteredReviews.length - INITIAL_SHOW}+)`}
                      </span>
                      <ChevronDown
                        className={`size-4 transition-transform duration-300 ${
                          showAll ? "rotate-180 text-emerald-700" : ""
                        }`}
                      />
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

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

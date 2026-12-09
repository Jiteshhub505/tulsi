import { NextRequest, NextResponse } from "next/server";
import connectDB from "@/db/mongoose";
import { Rating } from "@/db/models";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const productId = searchParams.get("productId");
    const sort = searchParams.get("sort") || "recent";
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    if (!productId) {
      return NextResponse.json(
        { success: false, message: "productId is required" },
        { status: 400 }
      );
    }

    await connectDB();

    // Fetch all reviews for this product
    const allReviews = await Rating.find({ productId }).sort({ createdAt: -1 }).lean();

    // Compute aggregate statistics
    const totalRatings = allReviews.length;
    const ratingCounts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let ratingSum = 0;

    const criteriaTotals = {
      accuracy: 0,
      quality: 0,
      value: 0,
      packaging: 0,
      delivery: 0,
    };

    allReviews.forEach((r: any) => {
      const rounded = Math.min(5, Math.max(1, Math.round(r.rating || 5)));
      ratingCounts[rounded as 1 | 2 | 3 | 4 | 5] =
        (ratingCounts[rounded as 1 | 2 | 3 | 4 | 5] || 0) + 1;
      ratingSum += r.rating || 5;

      const crit = r.criteria || {};
      criteriaTotals.accuracy += crit.accuracy ?? 5;
      criteriaTotals.quality += crit.quality ?? 5;
      criteriaTotals.value += crit.value ?? 5;
      criteriaTotals.packaging += crit.packaging ?? 5;
      criteriaTotals.delivery += crit.delivery ?? 4.8;
    });

    const averageRating =
      totalRatings > 0 ? Number((ratingSum / totalRatings).toFixed(1)) : 5.0;

    const ratingPercentages = {
      5: totalRatings > 0 ? Math.round((ratingCounts[5] / totalRatings) * 100) : 0,
      4: totalRatings > 0 ? Math.round((ratingCounts[4] / totalRatings) * 100) : 0,
      3: totalRatings > 0 ? Math.round((ratingCounts[3] / totalRatings) * 100) : 0,
      2: totalRatings > 0 ? Math.round((ratingCounts[2] / totalRatings) * 100) : 0,
      1: totalRatings > 0 ? Math.round((ratingCounts[1] / totalRatings) * 100) : 0,
    };

    const criteriaAverages = {
      accuracy:
        totalRatings > 0
          ? Number((criteriaTotals.accuracy / totalRatings).toFixed(1))
          : 5.0,
      quality:
        totalRatings > 0
          ? Number((criteriaTotals.quality / totalRatings).toFixed(1))
          : 4.8,
      value:
        totalRatings > 0
          ? Number((criteriaTotals.value / totalRatings).toFixed(1))
          : 4.9,
      packaging:
        totalRatings > 0
          ? Number((criteriaTotals.packaging / totalRatings).toFixed(1))
          : 5.0,
      delivery:
        totalRatings > 0
          ? Number((criteriaTotals.delivery / totalRatings).toFixed(1))
          : 4.7,
    };

    // Filter reviews if search term is provided
    let filteredReviews = allReviews;
    if (search) {
      filteredReviews = allReviews.filter(
        (r: any) =>
          r.userName?.toLowerCase().includes(search) ||
          r.comment?.toLowerCase().includes(search) ||
          r.title?.toLowerCase().includes(search)
      );
    }

    // Sort reviews
    if (sort === "highest") {
      filteredReviews.sort(
        (a: any, b: any) =>
          b.rating - a.rating ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else if (sort === "lowest") {
      filteredReviews.sort(
        (a: any, b: any) =>
          a.rating - b.rating ||
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    } else {
      // most recent
      filteredReviews.sort(
        (a: any, b: any) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    }

    return NextResponse.json({
      success: true,
      reviews: filteredReviews,
      stats: {
        totalRatings,
        averageRating,
        ratingCounts,
        ratingPercentages,
        criteriaAverages,
      },
    });
  } catch (error: any) {
    console.error("GET_REVIEWS_ERROR", error);
    return NextResponse.json(
      { success: false, message: error.message || "Failed to fetch reviews" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const { productId, userName, rating, comment, location, criteria } = body;

    if (!productId || !userName || !rating || !comment) {
      return NextResponse.json(
        {
          success: false,
          message: "productId, userName, rating and comment are required",
        },
        { status: 400 }
      );
    }

    await connectDB();

    const newReview = await Rating.create({
      productId,
      userName: userName.trim(),
      rating: Number(rating),
      comment: comment.trim(),
      location: (location || "").trim(),
      verifiedPurchase: true,
      criteria: {
        accuracy: Number(criteria?.accuracy ?? 5),
        quality: Number(criteria?.quality ?? 5),
        value: Number(criteria?.value ?? 5),
        packaging: Number(criteria?.packaging ?? 5),
        delivery: Number(criteria?.delivery ?? 5),
      },
      createdAt: new Date(),
    });

    return NextResponse.json({
      success: true,
      review: newReview,
    });
  } catch (error: any) {
    console.error("POST_REVIEW_ERROR", error);
    return NextResponse.json(
      { success: false, message: error.message || "Failed to submit review" },
      { status: 500 }
    );
  }
}

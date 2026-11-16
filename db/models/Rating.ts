import { Schema, models, model } from "mongoose";
import { uuid, sharedOptions } from "./_shared";

const ratingSchema = new Schema(
  {
    _id: { type: String, default: uuid },
    userId: { type: String, default: null },
    productId: { type: String, required: true, index: true },
    userName: { type: String, required: true },
    userAvatar: { type: String, default: null },
    rating: { type: Number, required: true, min: 1, max: 5 }, // 1-5
    title: { type: String, default: "" },
    comment: { type: String, required: true },
    verifiedPurchase: { type: Boolean, default: true },
    location: { type: String, default: "" },
    criteria: {
      accuracy: { type: Number, default: 5 },
      quality: { type: Number, default: 5 },
      value: { type: Number, default: 5 },
      packaging: { type: Number, default: 5 },
      delivery: { type: Number, default: 5 },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { ...sharedOptions, _id: false },
);

ratingSchema.index({ productId: 1, createdAt: -1 });

export const Rating = models.Rating || model("Rating", ratingSchema, "ratings");
export default Rating;


import mongoose, { Document, Model } from "mongoose";

export type ReviewCreatorType = "User" | "Employee";
export type ReviewSource = "website" | "admin";

export interface IReviewReply {
  message: string;
  repliedBy: mongoose.Types.ObjectId;
  repliedByType: ReviewCreatorType;
  repliedAt: Date;
}

export interface IReview extends Document {
  product: mongoose.Types.ObjectId;
  name: string;
  isAnonymous: boolean;
  stars: number;
  message: string;
  media: string[];
  source: ReviewSource;
  reply?: IReviewReply;
  createdBy?: mongoose.Types.ObjectId;
  createdByType?: ReviewCreatorType;
  createdAt: Date;
  updatedAt: Date;
}

type ReviewModel = Model<IReview>;

const replySchema = new mongoose.Schema<IReviewReply>(
  {
    message: { type: String, required: true, trim: true, maxlength: 1000 },
    repliedBy: { type: mongoose.Schema.Types.ObjectId, refPath: "reply.repliedByType" },
    repliedByType: { type: String, enum: ["User", "Employee"], default: "User" },
    repliedAt: { type: Date, default: Date.now },
  },
  { _id: false },
);

const reviewSchema = new mongoose.Schema<IReview, ReviewModel>(
  {
    product: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: [true, "Product is required"],
    },
    name: { type: String, required: true, trim: true, maxlength: 60 },
    isAnonymous: { type: Boolean, default: false },
    stars: {
      type: Number,
      required: [true, "Stars are required"],
      min: [1, "Stars must be at least 1"],
      max: [5, "Stars cannot exceed 5"],
      validate: { validator: Number.isInteger, message: "Stars must be a whole number" },
    },
    message: { type: String, required: [true, "Message is required"], trim: true, maxlength: 1000 },
    media: { type: [String], default: [] },
    source: { type: String, enum: ["website", "admin"], default: "website" },
    reply: { type: replySchema },
    createdByType: { type: String, enum: ["User", "Employee"] },
    createdBy: { type: mongoose.Schema.Types.ObjectId, refPath: "createdByType" },
  },
  { timestamps: true },
);

reviewSchema.index({ createdAt: -1 });
reviewSchema.index({ stars: 1 });
reviewSchema.index({ product: 1, createdAt: -1 });

export const Review = mongoose.model<IReview, ReviewModel>("Review", reviewSchema);

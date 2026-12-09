import mongoose, { Document, Model } from "mongoose";

export type ProductCreatorType = "User" | "Employee";

export const COLLECTION_SEASONS = [
  "winter",
  "summer",
  "all-seasons",
  "shawls",
  "perfumes",
  "body-sprays",
] as const;

export const PRODUCT_PRICE_TYPES = ["purchase", "wholesale", "sale", "custom"] as const;

export type CollectionSeason = (typeof COLLECTION_SEASONS)[number];

export type ProductColors = {
  colorId?: mongoose.Types.ObjectId;
  media: string;
};

export interface IProduct extends Document {
  title: string;
  slug: string;
  description: string;
  stock: mongoose.Types.ObjectId;
  priceType: string;
  price: number;
  size: string;
  media?: string;
  collections: CollectionSeason;
  category: string;
  extraCutting: boolean;
  careInstructions: string[];
  colors?: ProductColors[];
  isAvailable: boolean;
  createdBy: mongoose.Types.ObjectId;
  createdByType: ProductCreatorType;
  createdAt: Date;
  updatedAt: Date;
}

type ProductModel = Model<IProduct>;

const productColorSchema = new mongoose.Schema<ProductColors>(
  {
    colorId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    media: {
      type: String,
      required: [true, "Media is required"],
      trim: true,
    },
  },
  { _id: false },
);

const productSchema = new mongoose.Schema<IProduct, ProductModel>(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
    },
    slug: {
      type: String,
      required: [true, "Slug is required"],
      unique: true,
      lowercase: true,
      trim: true,
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
    },
    stock: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Stock",
      required: [true, "Stock is required"],
    },
    priceType: {
      type: String,
      enum: PRODUCT_PRICE_TYPES,
      default: "sale",
      required: [true, "Price type is required"],
    },
    price: {
      type: Number,
      required: [true, "Price is required"],
      min: [0, "Price cannot be negative"],
    },
    size: {
      type: String,
      required: [true, "Size is required"],
      trim: true,
    },
    media: {
      type: String,
      trim: true,
    },
    collections: {
      type: String,
      enum: COLLECTION_SEASONS,
      required: [true, "Collection is required"],
    },
    category: {
      type: String,
      required: [true, "Category is required"],
      trim: true,
      lowercase: true,
    },
    extraCutting: {
      type: Boolean,
      default: false,
    },
    careInstructions: {
      type: [String],
      default: [],
    },
    colors: {
      type: [productColorSchema],
      default: [],
    },
    isAvailable: {
      type: Boolean,
      default: true,
    },
    createdByType: {
      type: String,
      enum: ["User", "Employee"],
      required: [true, "Created by type is required"],
      default: "User",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      refPath: "createdByType",
      required: [true, "Created by is required"],
    },
  },
  {
    timestamps: true,
  },
);

productSchema.index({ stock: 1 }, { unique: true });
productSchema.index({ collections: 1, category: 1, createdAt: -1 });
productSchema.index({ isAvailable: 1 });

export const Product = mongoose.model<IProduct, ProductModel>("Product", productSchema);

import { Request, Response } from "express";
import mongoose from "mongoose";

import { statusCodes } from "@/constants";
import { Product } from "@/modules/products";
import { catchAsync } from "@/utils";
import fileHelper from "@/utils/file-helper";

import { getNextAnonymousName, Review, ReviewSource } from "../model";

const MAX_NAME = 60;
const MAX_MESSAGE = 1000;
const MAX_MEDIA = 5;

const PUBLIC_SELECT = "-createdBy -createdByType -reply.repliedBy -reply.repliedByType";

const parseStars = (value: unknown) => {
  const stars = Number(value);
  return Number.isInteger(stars) && stars >= 1 && stars <= 5 ? stars : null;
};

const getCreator = (req: Request) => ({
  id: req.user?._id,
  type: req.user?.type === "owner" ? ("User" as const) : ("Employee" as const),
});

const createReviewHandler = (source: ReviewSource) =>
  catchAsync(async (req: Request, res: Response) => {
    const uploaded = ([] as string[]).concat(req.body?.media ?? []);

    const discard = async () => {
      if (uploaded.length) await fileHelper.deleteMultipleFiles(uploaded);
    };

    const reject = async (message: string) => {
      await discard();
      return res.status(statusCodes.BAD_REQUEST).json({ message });
    };

    try {
      const { name, stars, message, product: productId } = req.body;

      if (!productId) return reject("Product is required");
      if (!mongoose.Types.ObjectId.isValid(productId)) return reject("Invalid product id");
      if (!(await Product.exists({ _id: productId }))) return reject("Product not found");

      const parsedStars = parseStars(stars);
      const trimmedName = typeof name === "string" ? name.trim() : "";
      const trimmedMessage = typeof message === "string" ? message.trim() : "";

      if (parsedStars === null) return reject("Stars must be a whole number between 1 and 5");
      if (!trimmedMessage) return reject("Message is required");
      if (trimmedMessage.length > MAX_MESSAGE) {
        return reject(`Message cannot exceed ${MAX_MESSAGE} characters`);
      }
      if (trimmedName.length > MAX_NAME) {
        return reject(`Name cannot exceed ${MAX_NAME} characters`);
      }
      if (uploaded.length > MAX_MEDIA) {
        return reject(`You can upload up to ${MAX_MEDIA} images`);
      }

      const isAnonymous = !trimmedName;
      const creator = getCreator(req);

      const review = await Review.create({
        product: productId,
        name: isAnonymous ? await getNextAnonymousName() : trimmedName,
        isAnonymous,
        stars: parsedStars,
        message: trimmedMessage,
        media: uploaded,
        source,
        ...(source === "admin" && { createdBy: creator.id, createdByType: creator.type }),
      });

      return res.status(statusCodes.CREATED).json({
        message: "Review submitted successfully",
        data: review,
      });
    } catch (error: any) {
      await discard();

      return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
        message: error.message || "Failed to submit review",
      });
    }
  });

export const createWebsiteReview = createReviewHandler("website");
export const createAdminReview = createReviewHandler("admin");

export const getReviews = catchAsync(async (req: Request, res: Response) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.min(Math.max(Number(req.query.limit) || 30, 1), 100);
    const stars = parseStars(req.query.stars);
    const product = typeof req.query.product === "string" ? req.query.product : "";

    if (product && !mongoose.Types.ObjectId.isValid(product)) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Invalid product id" });
    }

    const scope = product ? { product: new mongoose.Types.ObjectId(product) } : {};
    const filter: Record<string, unknown> = { ...scope };
    if (stars !== null) filter.stars = stars;

    const [reviews, total, grouped] = await Promise.all([
      Review.find(filter)
        .select(PUBLIC_SELECT)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit),
      Review.countDocuments(filter),
      Review.aggregate([{ $match: scope }, { $group: { _id: "$stars", count: { $sum: 1 } } }]),
    ]);

    const breakdown: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let sum = 0;
    let count = 0;

    for (const row of grouped) {
      breakdown[row._id] = row.count;
      sum += row._id * row.count;
      count += row.count;
    }

    return res.status(statusCodes.OK).json({
      message: "Reviews fetched successfully",
      data: {
        reviews,
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
        summary: {
          average: count ? Math.round((sum / count) * 10) / 10 : 0,
          total: count,
          breakdown,
        },
      },
    });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to fetch reviews",
    });
  }
});

export const replyToReview = catchAsync(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";

    if (!mongoose.Types.ObjectId.isValid(id as string)) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Invalid review id" });
    }

    if (!message) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Reply message is required" });
    }

    if (message.length > MAX_MESSAGE) {
      return res.status(statusCodes.BAD_REQUEST).json({
        message: `Reply cannot exceed ${MAX_MESSAGE} characters`,
      });
    }

    const creator = getCreator(req);

    const review = await Review.findByIdAndUpdate(
      id,
      {
        $set: {
          reply: {
            message,
            repliedBy: creator.id,
            repliedByType: creator.type,
            repliedAt: new Date(),
          },
        },
      },
      { new: true, runValidators: true },
    );

    if (!review) {
      return res.status(statusCodes.NOT_FOUND).json({ message: "Review not found" });
    }

    return res.status(statusCodes.OK).json({ message: "Reply saved successfully", data: review });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to save reply",
    });
  }
});

export const deleteReviewReply = catchAsync(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id as string)) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Invalid review id" });
    }

    const review = await Review.findByIdAndUpdate(id, { $unset: { reply: "" } }, { new: true });

    if (!review) {
      return res.status(statusCodes.NOT_FOUND).json({ message: "Review not found" });
    }

    return res.status(statusCodes.OK).json({ message: "Reply removed successfully", data: review });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to remove reply",
    });
  }
});

export const deleteReview = catchAsync(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id as string)) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Invalid review id" });
    }

    const review = await Review.findByIdAndDelete(id);

    if (!review) {
      return res.status(statusCodes.NOT_FOUND).json({ message: "Review not found" });
    }

    if (review.media.length > 0) await fileHelper.deleteMultipleFiles(review.media);

    return res.status(statusCodes.OK).json({ message: "Review deleted successfully" });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to delete review",
    });
  }
});

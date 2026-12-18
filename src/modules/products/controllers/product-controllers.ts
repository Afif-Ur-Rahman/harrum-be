import { Request, Response } from "express";
import mongoose from "mongoose";

import { statusCodes } from "@/constants";
import { NO_COLOR_VARIANT_TYPES, Stock } from "@/modules/stock";
import { catchAsync } from "@/utils";
import fileHelper from "@/utils/file-helper";

import { COLLECTION_SEASONS, PRODUCT_PRICE_TYPES, Product, ProductColors } from "../model";

const slugify = (value: string) =>
  value
    .toLowerCase()
    .trim()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

const toBoolean = (value: unknown, fallback = false) =>
  value === undefined ? fallback : value === true || value === "true";

const generateUniqueSlug = async (title: string) => {
  const base = slugify(title) || "product";
  let slug = base;
  let counter = 1;

  while (await Product.exists({ slug })) {
    counter += 1;
    slug = `${base}-${counter}`;
  }

  return slug;
};

const getStockUnitPrice = (
  stock: { purchasePrice: number; wholesalePrice: number; salePrice: number },
  priceType: string,
) => {
  if (priceType === "purchase") return stock.purchasePrice;
  if (priceType === "wholesale") return stock.wholesalePrice;
  return stock.salePrice;
};

const validateMediaAndColors = (
  stock: { type: string; variants: { _id?: mongoose.Types.ObjectId }[] },
  media: unknown,
  colors: unknown,
): { error?: string; media?: string; colors?: ProductColors[] } => {
  const hasNoColors = NO_COLOR_VARIANT_TYPES.includes(stock.type);

  if (hasNoColors) {
    if (typeof media !== "string" || !media.trim()) {
      return { error: "Media is required for this product type" };
    }

    return { media: media.trim(), colors: [] };
  }

  if (!Array.isArray(colors) || colors.length === 0) {
    return { error: "At least one color is required for this product type" };
  }

  const stockColorIds = new Set(stock.variants.map((variant) => String(variant._id)));
  const seen = new Set<string>();
  const normalized: ProductColors[] = [];

  for (const color of colors) {
    const colorId = color?.color ? String(color.color) : "";
    const colorMedia = typeof color?.media === "string" ? color.media.trim() : "";

    if (!colorId || !mongoose.Types.ObjectId.isValid(colorId)) {
      return { error: "Each color must have a valid colorId" };
    }

    if (!stockColorIds.has(colorId)) {
      return { error: "One or more colors do not exist in the selected stock" };
    }

    if (seen.has(colorId)) {
      return { error: "Duplicate colors are not allowed" };
    }

    if (!colorMedia) {
      return { error: "Each color must have media" };
    }

    seen.add(colorId);
    normalized.push({ color: new mongoose.Types.ObjectId(colorId), media: colorMedia });
  }

  return { colors: normalized };
};

const normalizeCareInstructions = (value: unknown) =>
  Array.isArray(value) ? value.map((item) => String(item).trim()).filter(Boolean) : [];

type ProductColorResponse = {
  _id?: mongoose.Types.ObjectId;
  color: string;
  quantity: number;
  media: string;
};

const serializeProductColors = (product: any): any => {
  const obj = typeof product?.toObject === "function" ? product.toObject() : product;
  const variants: { _id: mongoose.Types.ObjectId; color: string; quantity: number }[] =
    obj?.stock?.variants ?? [];

  const variantMap = new Map(variants.map((variant) => [String(variant._id), variant]));

  obj.colors = ((obj.colors ?? []) as ProductColors[]).map((entry): ProductColorResponse => {
    const variant = variantMap.get(String(entry.color));
    return {
      _id: variant?._id ?? entry.color,
      color: variant?.color ?? "",
      quantity: variant?.quantity ?? 0,
      media: entry.media,
    };
  });

  // Variants are only needed to resolve colors — keep the public payload clean
  if (obj.stock && typeof obj.stock === "object") {
    delete obj.stock.variants;
  }

  return obj;
};

export const getProducts = catchAsync(async (req: Request, res: Response) => {
  try {
    const page = Math.max(Number(req.query.page) || 1, 1);
    const limit = Math.max(Number(req.query.limit) || 30, 1);
    const collection = (req.query.collection as string)?.trim();
    const category = (req.query.category as string)?.trim().toLowerCase();
    const search = (req.query.search as string)?.trim();
    const isAvailable = (req.query.isAvailable as string)?.trim();

    const filter: Record<string, unknown> = {};

    if (collection) filter.collections = collection;
    if (category) filter.category = category;

    if (search) {
      filter.title = new RegExp(search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    }

    // Unauthenticated (public) requests only ever see available products
    if (!req.user) {
      filter.isAvailable = true;
    } else if (isAvailable === "true" || isAvailable === "false") {
      filter.isAvailable = isAvailable === "true";
    }

    const skip = (page - 1) * limit;

    const [products, total] = await Promise.all([
      Product.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("stock", "name brand type size variants"),
      Product.countDocuments(filter),
    ]);

    return res.status(statusCodes.OK).json({
      message: "Products fetched successfully",
      data: {
        products: products.map(serializeProductColors),
        total,
        page,
        totalPages: Math.ceil(total / limit) || 1,
      },
    });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to fetch products",
      error,
    });
  }
});

export const getProductBySlug = catchAsync(async (req: Request, res: Response) => {
  try {
    const { slug } = req.params;

    const filter: Record<string, unknown> = { slug: String(slug).toLowerCase() };

    if (!req.user) filter.isAvailable = true;

    const product = await Product.findOne(filter).populate(
      "stock",
      "name brand type size variants",
    );

    if (!product) {
      return res.status(statusCodes.NOT_FOUND).json({ message: "Product not found" });
    }

    return res.status(statusCodes.OK).json({
      message: "Product fetched successfully",
      data: serializeProductColors(product),
    });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to fetch product",
      error,
    });
  }
});

export const createProduct = catchAsync(async (req: Request, res: Response) => {
  try {
    const createdBy = req.user?._id;
    const createdByType = req.user?.type === "owner" ? "User" : "Employee";

    const {
      title,
      description,
      stock: stockId,
      priceType = "sale",
      price,
      size,
      media,
      colors,
      collections,
      category,
      extraCutting,
      careInstructions,
      isAvailable,
    } = req.body;

    if (!title || !description || !stockId || !collections || !category) {
      return res.status(statusCodes.BAD_REQUEST).json({
        message: "Title, description, stock, collection and category are required",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(stockId)) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Invalid stock id" });
    }

    if (!COLLECTION_SEASONS.includes(collections)) {
      return res.status(statusCodes.BAD_REQUEST).json({
        message: `Invalid collection. Allowed collections are: ${COLLECTION_SEASONS.join(", ")}`,
      });
    }

    if (!PRODUCT_PRICE_TYPES.includes(priceType)) {
      return res.status(statusCodes.BAD_REQUEST).json({
        message: `Invalid price type. Allowed types are: ${PRODUCT_PRICE_TYPES.join(", ")}`,
      });
    }

    const stock = await Stock.findById(stockId);

    if (!stock) {
      return res.status(statusCodes.NOT_FOUND).json({ message: "Stock not found" });
    }

    const existing = await Product.exists({ stock: stockId });

    if (existing) {
      return res.status(statusCodes.CONFLICT).json({
        message: "A product already exists for this stock item",
      });
    }

    let finalPrice: number;

    if (priceType === "custom") {
      finalPrice = Number(price);

      if (isNaN(finalPrice) || finalPrice < 0) {
        return res.status(statusCodes.BAD_REQUEST).json({
          message: "A valid price is required for custom price type",
        });
      }
    } else {
      finalPrice = getStockUnitPrice(stock, priceType);
    }

    const uploaded = ([] as string[]).concat(media ?? []);

    const result = validateMediaAndColors(
      stock,
      uploaded[0],
      Array.isArray(colors)
        ? colors.map((color: { colorId?: string }, index: number) => ({
            color: color?.colorId,
            media: uploaded[index],
          }))
        : colors,
    );

    if (result.error) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: result.error });
    }

    const slug = await generateUniqueSlug(title);

    const product = await Product.create({
      title,
      slug,
      description,
      stock: stock._id,
      priceType,
      price: finalPrice,
      size: size || stock.size,
      media: result.media,
      colors: result.colors,
      collections,
      category,
      extraCutting: toBoolean(extraCutting),
      careInstructions: normalizeCareInstructions(careInstructions),
      isAvailable: toBoolean(isAvailable, true),
      createdBy,
      createdByType,
    });

    return res.status(statusCodes.CREATED).json({
      message: "Product created successfully",
      data: product,
    });
  } catch (error: any) {
    if (error.code === 11000) {
      return res.status(statusCodes.CONFLICT).json({
        message: "A product already exists for this stock item",
      });
    }

    return res.status(statusCodes.BAD_REQUEST).json({
      message: error.message || "Failed to create product",
      error,
    });
  }
});

export const updateProduct = catchAsync(async (req: Request, res: Response) => {
  const uploaded = ([] as string[]).concat(req.body?.media ?? []);
  const replaced: string[] = [];
  let saved = false;

  const discardUploads = async () => {
    if (!saved && uploaded.length) await fileHelper.deleteMultipleFiles(uploaded);
  };

  const reject = async (status: number, message: string) => {
    await discardUploads();
    return res.status(status).json({ message });
  };

  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id as string)) {
      return reject(statusCodes.BAD_REQUEST, "Invalid product id");
    }

    const product = await Product.findById(id);

    if (!product) return reject(statusCodes.NOT_FOUND, "Product not found");

    const {
      title,
      description,
      priceType,
      price,
      size,
      colors,
      collections,
      category,
      extraCutting,
      careInstructions,
      isAvailable,
    } = req.body;

    const stock = await Stock.findById(product.stock);

    if (!stock) return reject(statusCodes.NOT_FOUND, "Linked stock not found");

    if (collections !== undefined) {
      if (!COLLECTION_SEASONS.includes(collections)) {
        return reject(
          statusCodes.BAD_REQUEST,
          `Invalid collection. Allowed collections are: ${COLLECTION_SEASONS.join(", ")}`,
        );
      }
      product.collections = collections;
    }

    if (priceType !== undefined || price !== undefined) {
      const nextPriceType = priceType ?? product.priceType;

      if (!PRODUCT_PRICE_TYPES.includes(nextPriceType)) {
        return reject(
          statusCodes.BAD_REQUEST,
          `Invalid price type. Allowed types are: ${PRODUCT_PRICE_TYPES.join(", ")}`,
        );
      }

      if (nextPriceType === "custom") {
        const customPrice = Number(price ?? product.price);

        if (isNaN(customPrice) || customPrice < 0) {
          return reject(statusCodes.BAD_REQUEST, "A valid price is required for custom price type");
        }

        product.price = customPrice;
      } else {
        product.price = getStockUnitPrice(stock, nextPriceType);
      }

      product.priceType = nextPriceType;
    }

    // ── Images ────────────────────────────────────────────────────────────
    if (uploaded.length > 0) {
      if (NO_COLOR_VARIANT_TYPES.includes(stock.type)) {
        if (uploaded.length > 1) {
          return reject(statusCodes.BAD_REQUEST, "Only one image is allowed for this product");
        }

        if (product.media) replaced.push(product.media);
        product.media = uploaded[0];
      } else {
        const updates: { colorId?: string }[] = Array.isArray(colors) ? colors : [];

        if (updates.length !== uploaded.length) {
          return reject(statusCodes.BAD_REQUEST, "Every uploaded image needs a matching colorId");
        }

        const seen = new Set<string>();

        for (let index = 0; index < updates.length; index++) {
          const colorId = updates[index]?.colorId ? String(updates[index].colorId) : "";
          const entry = product.colors?.find((item) => String(item.color) === colorId);

          if (!entry) {
            return reject(
              statusCodes.BAD_REQUEST,
              "One or more colors do not belong to this product",
            );
          }

          if (seen.has(colorId)) {
            return reject(statusCodes.BAD_REQUEST, "Duplicate colors are not allowed");
          }

          seen.add(colorId);

          if (entry.media) replaced.push(entry.media);
          entry.media = uploaded[index];
        }
      }
    }

    if (title !== undefined) product.title = title;
    if (description !== undefined) product.description = description;
    if (size !== undefined) product.size = size;
    if (category !== undefined) product.category = category;
    if (extraCutting !== undefined) product.extraCutting = toBoolean(extraCutting);
    if (careInstructions !== undefined) {
      product.careInstructions = normalizeCareInstructions(careInstructions);
    }
    if (isAvailable !== undefined) product.isAvailable = toBoolean(isAvailable, true);

    await product.save();
    saved = true;

    if (replaced.length > 0) await fileHelper.deleteMultipleFiles(replaced);

    await product.populate("stock", "name brand type size variants");

    return res.status(statusCodes.OK).json({
      message: "Product updated successfully",
      data: serializeProductColors(product),
    });
  } catch (error: any) {
    await discardUploads();

    return res.status(statusCodes.BAD_REQUEST).json({
      message: error.message || "Failed to update product",
      error,
    });
  }
});

export const deleteProduct = catchAsync(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id as string)) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Invalid product id" });
    }

    const product = await Product.findByIdAndDelete(id);

    if (!product) {
      return res.status(statusCodes.NOT_FOUND).json({ message: "Product not found" });
    }

    const images = [product.media, ...(product.colors ?? []).map((color) => color.media)].filter(
      (url): url is string => typeof url === "string" && url.trim().length > 0,
    );

    if (images.length > 0) await fileHelper.deleteMultipleFiles(images);

    return res.status(statusCodes.OK).json({ message: "Product deleted successfully" });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to delete product",
      error,
    });
  }
});

export const toggleProductAvailability = catchAsync(async (req: Request, res: Response) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id as string)) {
      return res.status(statusCodes.BAD_REQUEST).json({ message: "Invalid product id" });
    }

    const product = await Product.findById(id);

    if (!product) {
      return res.status(statusCodes.NOT_FOUND).json({ message: "Product not found" });
    }

    product.isAvailable = !product.isAvailable;
    await product.save();
    await product.populate("stock", "name brand type size variants");

    return res.status(statusCodes.OK).json({
      message: product.isAvailable ? "Product is now available" : "Product is now hidden",
      data: serializeProductColors(product),
    });
  } catch (error: any) {
    return res.status(statusCodes.INTERNAL_SERVER_ERROR).json({
      message: error.message || "Failed to update availability",
      error,
    });
  }
});

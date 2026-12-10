import fs from "fs";
import path from "path";

import { Request, Response, NextFunction } from "express";
import multer from "multer";

import { uploadFileToAws } from "@/config";
import { AWS, SERVER_URL, statusCodes } from "@/constants";

interface UploadOptions {
  destinationPath: string;
  propertyName?: string;
  fields?: { name: string; maxCount?: number; isMultipleField?: boolean }[];
  maxFileSize?: number;
  isMultiple?: boolean;
  isOptional?: boolean;
}

const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp", "image/avif"];

const createStorage = (destinationPath: string) =>
  multer.diskStorage({
    destination: (_req, _file, cb) => {
      if (!fs.existsSync(destinationPath)) {
        fs.mkdirSync(destinationPath, { recursive: true });
      }
      cb(null, destinationPath);
    },
    filename: (_req, file, cb) => {
      const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
      cb(null, `${uniqueSuffix}${path.extname(file.originalname).toLowerCase()}`);
    },
  });

const fileFilter = (_req: Request, file: Express.Multer.File, cb: multer.FileFilterCallback) => {
  if (!ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    return cb(new Error("Only JPG, PNG, WEBP and AVIF images are allowed"));
  }
  cb(null, true);
};

// Uploads to S3 when AWS is configured (the helper deletes the temp file),
// otherwise keeps the file on disk and returns a URL served by /uploads.
const processImage = async (file: Express.Multer.File): Promise<string> => {
  const filePath = file.path.replace(/\\/g, "/");

  if (AWS.ACCESSKEYID) {
    return uploadFileToAws(filePath, file.path, file.mimetype);
  }

  return `${SERVER_URL}/${filePath}`;
};

export const uploadMiddleware = (options: UploadOptions) => {
  const {
    destinationPath,
    propertyName,
    fields,
    maxFileSize = 10 * 1024 * 1024,
    isMultiple = false,
    isOptional = false,
  } = options;

  const multerUpload = multer({
    storage: createStorage(destinationPath),
    fileFilter,
    limits: { fileSize: maxFileSize },
  });

  return (req: Request, res: Response, next: NextFunction) => {
    let upload;

    if (fields) upload = multerUpload.fields(fields);
    else if (isMultiple) upload = multerUpload.array(propertyName!, 10);
    else upload = multerUpload.single(propertyName!);

    upload(req, res, async (err) => {
      try {
        if (err) throw err;
        if (!req.body) req.body = {};

        // Case 1: named fields
        if (fields) {
          const filesByField = (req.files ?? {}) as Record<string, Express.Multer.File[]>;

          for (const field of fields) {
            const files = filesByField[field.name];
            if (!files?.length) continue;

            req.body[field.name] =
              field.isMultipleField || (field.maxCount && field.maxCount > 1)
                ? await Promise.all(files.map(processImage))
                : await processImage(files[0]);
          }
        }

        // Case 2: multiple files under one property
        else if (isMultiple) {
          const files = (req.files ?? []) as Express.Multer.File[];

          if (!files.length && !isOptional) {
            throw new Error(`No files uploaded for "${propertyName}"`);
          }

          if (files.length) {
            req.body[propertyName!] = await Promise.all(files.map(processImage));
          }
        }

        // Case 3: single file
        else if (req.file) {
          req.body[propertyName!] = await processImage(req.file);
        } else if (!isOptional) {
          throw new Error(`No file uploaded for "${propertyName}"`);
        }

        next();
      } catch (error: any) {
        return res.status(statusCodes.BAD_REQUEST).json({
          message: error.message || "Upload failed",
        });
      }
    });
  };
};

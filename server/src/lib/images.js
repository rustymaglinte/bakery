import { randomUUID } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import multer from "multer";
import sharp from "sharp";
import { HttpError } from "./httpError.js";

export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);
const ALLOWED_FORMATS = new Set(["jpeg", "png", "webp"]);
const INVALID_TYPE = "Image must be a JPEG, PNG or WebP file";

// Accepts a single optional "image" file into memory; it is re-encoded by
// saveProductImage before anything touches the disk.
export const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1, fields: 10 },
  fileFilter(req, file, cb) {
    if (ALLOWED_MIME_TYPES.has(file.mimetype)) return cb(null, true);
    return cb(new HttpError(400, INVALID_TYPE, { image: INVALID_TYPE }));
  },
}).single("image");

// Validates the real file contents (not just the declared type), fixes
// orientation, scales to at most 1600px and stores it as WebP under a random name.
export async function saveProductImage(buffer, uploadDir) {
  let metadata;
  try {
    metadata = await sharp(buffer).metadata();
  } catch {
    throw new HttpError(400, INVALID_TYPE, { image: "The file is not a valid image" });
  }
  if (!ALLOWED_FORMATS.has(metadata.format)) {
    throw new HttpError(400, INVALID_TYPE, { image: INVALID_TYPE });
  }

  await fs.mkdir(uploadDir, { recursive: true });
  const fileName = `${randomUUID()}.webp`;
  try {
    await sharp(buffer, { limitInputPixels: 50_000_000 })
      .rotate()
      .resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toFile(path.join(uploadDir, fileName));
  } catch {
    throw new HttpError(400, "Image could not be processed", {
      image: "The image could not be processed",
    });
  }
  return fileName;
}

export async function deleteImage(uploadDir, fileName) {
  // basename() keeps deletion inside the uploads directory no matter what is stored.
  await fs.rm(path.join(uploadDir, path.basename(fileName)), { force: true });
}

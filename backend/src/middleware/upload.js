import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import multer from 'multer';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

const ALLOWED_MIME_TYPES = new Map([
  ['image/jpeg', '.jpg'],
  ['image/jpg', '.jpg'],
  ['image/png', '.png'],
  ['image/webp', '.webp'],
  ['image/avif', '.avif'],
]);

const uploadRoot = path.resolve(process.cwd(), env.uploadDir);
fs.mkdirSync(uploadRoot, { recursive: true });

function matchesImageMagicBytes(buffer) {
  if (!buffer || buffer.length < 12) return false;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return true;
  }
  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return true;
  }
  // AVIF: ftypavif / ftypavis / ftypmif1
  const boxType = buffer.subarray(4, 8).toString('ascii');
  if (boxType === 'ftyp') {
    const brand = buffer.subarray(8, 12).toString('ascii');
    if (['avif', 'avis', 'mif1', 'heic'].includes(brand)) return true;
  }
  return false;
}

const storage = multer.memoryStorage();

export const imageUpload = multer({
  storage,
  limits: {
    fileSize: env.maxUploadSizeMb * 1024 * 1024,
    files: 8,
  },
  fileFilter(_req, file, cb) {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      return cb(new AppError('Only JPG, PNG, WebP, and AVIF images are allowed.', 400, 'INVALID_FILE_TYPE'));
    }
    return cb(null, true);
  },
});

/**
 * Storage adapter: saves validated image buffers to local disk in dev.
 * Swap this function to upload to Cloudinary/S3 in production without changing controllers.
 */
export async function persistUploadedImage(file, folder = 'general') {
  if (!file || !file.buffer) {
    throw new AppError('Missing image buffer.', 400, 'INVALID_UPLOAD');
  }
  if (!matchesImageMagicBytes(file.buffer)) {
    throw new AppError('Uploaded file content is not a valid supported image.', 400, 'INVALID_IMAGE_CONTENT');
  }
  const safeFolder = String(folder).replace(/[^a-z0-9_-]/gi, '') || 'general';
  const ext = ALLOWED_MIME_TYPES.get(file.mimetype) || '.jpg';
  const filename = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
  const dir = path.join(uploadRoot, safeFolder);
  fs.mkdirSync(dir, { recursive: true });
  const filePath = path.join(dir, filename);
  await fs.promises.writeFile(filePath, file.buffer);
  return {
    filename,
    folder: safeFolder,
    size: file.buffer.length,
    mimeType: file.mimetype,
    url: `/uploads/${safeFolder}/${filename}`,
  };
}

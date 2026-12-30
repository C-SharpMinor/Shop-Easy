import type { NextFunction, Request, Response } from 'express';
import multer from 'multer';
import { ALLOWED_IMAGE_MIMES, MAX_IMAGE_UPLOAD_BYTES } from '../services/storageService.js';
import { HttpError } from './errorHandler.js';

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_IMAGE_MIMES);

const imageUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter(_req, file, callback) {
    if (ALLOWED_MIME_SET.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(new HttpError(400, 'Unsupported image type. Upload a JPEG, PNG, or WebP image.'));
  },
});

const singleImageHandler = imageUpload.single('image');

export function uploadSingleImage(req: Request, res: Response, next: NextFunction): void {
  singleImageHandler(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        next(new HttpError(413, 'Image is too large. Maximum size is 2MB.'));
        return;
      }
      if (err.code === 'LIMIT_UNEXPECTED_FILE') {
        next(new HttpError(400, 'Upload a single file using the "image" field.'));
        return;
      }
      next(new HttpError(400, err.message));
      return;
    }

    next(err);
  });
}

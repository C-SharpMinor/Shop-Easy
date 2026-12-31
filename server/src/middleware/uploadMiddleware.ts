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
    fields: 0,
    parts: 2,
    headerPairs: 20,
  },
  fileFilter(_req, file, callback) {
    if (ALLOWED_MIME_SET.has(file.mimetype)) {
      callback(null, true);
      return;
    }
    callback(
      new HttpError(
        400,
        'Unsupported image type. Upload a JPEG, PNG, or WebP image.',
        undefined,
        'IMAGE_UNSUPPORTED_TYPE',
      ),
    );
  },
});

const singleImageHandler = imageUpload.single('image');

export function mapMulterErrorToHttpError(err: multer.MulterError): HttpError {
  switch (err.code) {
    case 'LIMIT_FILE_SIZE':
      return new HttpError(413, 'Image is too large. Maximum size is 2MB.', undefined, 'IMAGE_TOO_LARGE');
    case 'LIMIT_FILE_COUNT':
    case 'LIMIT_UNEXPECTED_FILE':
      return new HttpError(
        400,
        'Upload a single photo using the "image" field.',
        undefined,
        'IMAGE_UNEXPECTED_FIELD',
      );
    case 'LIMIT_PART_COUNT':
    case 'LIMIT_FIELD_COUNT':
    case 'LIMIT_FIELD_KEY':
    case 'LIMIT_FIELD_VALUE':
      return new HttpError(
        400,
        'Invalid upload request. Please upload one image file at a time.',
        undefined,
        'IMAGE_INVALID_MULTIPART',
      );
    default:
      return new HttpError(
        400,
        'Could not process the uploaded image. Please choose a valid JPEG, PNG, or WebP file.',
        undefined,
        'IMAGE_UPLOAD_INVALID',
      );
  }
}

export function uploadSingleImage(req: Request, res: Response, next: NextFunction): void {
  singleImageHandler(req, res, (err: unknown) => {
    if (!err) {
      next();
      return;
    }

    if (err instanceof multer.MulterError) {
      next(mapMulterErrorToHttpError(err));
      return;
    }

    next(err);
  });
}

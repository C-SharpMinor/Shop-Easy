import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import {
  ALLOWED_IMAGE_MIMES,
  detectImageFormat,
  extractVendorOwnedStoragePath,
  MAX_IMAGE_UPLOAD_BYTES,
  stripImageMetadata,
} from '../lib/imageFormat.js';
import { HttpError } from '../middleware/errorHandler.js';

export {
  ALLOWED_IMAGE_MIMES,
  detectImageFormat,
  extractVendorOwnedStoragePath,
  MAX_IMAGE_UPLOAD_BYTES,
  stripImageMetadata,
  type DetectedImageFormat,
} from '../lib/imageFormat.js';

let bucketReadyPromise: Promise<void> | null = null;

/**
 * Ensures the Supabase Storage bucket exists. Always resets the cached promise
 * on any rejection (including transient network exceptions) so future uploads
 * can recover automatically without a server restart.
 */
async function ensureStorageBucket(): Promise<void> {
  if (bucketReadyPromise) {
    return bucketReadyPromise;
  }

  const pending = (async () => {
    const bucket = env.SUPABASE_STORAGE_BUCKET;
    const { data, error: getError } = await supabase.storage.getBucket(bucket);

    if (!getError && data) {
      return;
    }

    const { error: createError } = await supabase.storage.createBucket(bucket, {
      public: true,
      fileSizeLimit: MAX_IMAGE_UPLOAD_BYTES,
      allowedMimeTypes: [...ALLOWED_IMAGE_MIMES],
    });

    if (createError && !createError.message.toLowerCase().includes('already exists')) {
      console.error(`[storage] Bucket "${bucket}" unavailable:`, createError);
      throw new HttpError(
        503,
        'Image storage is temporarily unavailable. Please try uploading again shortly.',
        undefined,
        'STORAGE_UNAVAILABLE',
      );
    }
  })().catch((err: unknown) => {
    bucketReadyPromise = null;
    if (err instanceof HttpError) {
      throw err;
    }
    console.error('[storage] Unexpected storage bucket initialization error:', err);
    throw new HttpError(
      503,
      'Image storage is temporarily unavailable. Please try uploading again shortly.',
      undefined,
      'STORAGE_UNAVAILABLE',
    );
  });

  bucketReadyPromise = pending;
  return pending;
}

export async function uploadVendorImage(vendorId: string, buffer: Buffer): Promise<string> {
  if (buffer.length === 0) {
    throw new HttpError(400, 'Uploaded image file is empty', undefined, 'IMAGE_EMPTY');
  }

  if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw new HttpError(413, 'Image is too large. Maximum size is 2MB.', undefined, 'IMAGE_TOO_LARGE');
  }

  const format = detectImageFormat(buffer);
  if (!format) {
    throw new HttpError(
      400,
      'Unsupported image format. Upload a JPEG, PNG, or WebP photo.',
      undefined,
      'IMAGE_UNSUPPORTED_FORMAT',
    );
  }

  await ensureStorageBucket();

  const sanitizedBuffer = stripImageMetadata(buffer, format);
  const bucket = env.SUPABASE_STORAGE_BUCKET;
  const objectPath = `${vendorId}/${randomUUID()}.${format.ext}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(objectPath, sanitizedBuffer, {
      contentType: format.mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    console.error('[storage] Failed to upload vendor image:', uploadError);
    throw new HttpError(
      500,
      'Could not upload image right now. Please try again in a moment.',
      undefined,
      'IMAGE_UPLOAD_FAILED',
    );
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new HttpError(
      500,
      'Image uploaded, but its public URL could not be resolved. Please try again.',
      undefined,
      'IMAGE_URL_FAILED',
    );
  }

  return data.publicUrl;
}

export async function removeVendorOwnedImage(
  vendorId: string,
  imageUrl: string | null | undefined,
): Promise<void> {
  const objectPath = extractVendorOwnedStoragePath(
    imageUrl,
    vendorId,
    env.SUPABASE_STORAGE_BUCKET,
    env.SUPABASE_URL,
  );

  if (!objectPath) {
    return;
  }

  try {
    const { error } = await supabase.storage
      .from(env.SUPABASE_STORAGE_BUCKET)
      .remove([objectPath]);

    if (error) {
      console.warn(`[storage] Failed to delete old image ${objectPath}:`, error.message);
    }
  } catch (err) {
    console.warn(`[storage] Unexpected error deleting ${objectPath}:`, err);
  }
}

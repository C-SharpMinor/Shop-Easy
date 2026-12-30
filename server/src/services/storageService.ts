import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import {
  ALLOWED_IMAGE_MIMES,
  detectImageFormat,
  extractVendorOwnedStoragePath,
  MAX_IMAGE_UPLOAD_BYTES,
} from '../lib/imageFormat.js';
import { HttpError } from '../middleware/errorHandler.js';

export {
  ALLOWED_IMAGE_MIMES,
  detectImageFormat,
  extractVendorOwnedStoragePath,
  MAX_IMAGE_UPLOAD_BYTES,
  type DetectedImageFormat,
} from '../lib/imageFormat.js';

let bucketReadyPromise: Promise<void> | null = null;

async function ensureStorageBucket(): Promise<void> {
  if (bucketReadyPromise) {
    return bucketReadyPromise;
  }

  bucketReadyPromise = (async () => {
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
      bucketReadyPromise = null;
      throw new HttpError(
        500,
        `Storage bucket "${bucket}" is unavailable: ${createError.message}`,
      );
    }
  })();

  return bucketReadyPromise;
}

export async function uploadVendorImage(vendorId: string, buffer: Buffer): Promise<string> {
  if (buffer.length === 0) {
    throw new HttpError(400, 'Uploaded image file is empty');
  }

  if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw new HttpError(413, 'Image is too large. Maximum size is 2MB.');
  }

  const format = detectImageFormat(buffer);
  if (!format) {
    throw new HttpError(400, 'Unsupported image format. Upload a JPEG, PNG, or WebP photo.');
  }

  await ensureStorageBucket();

  const bucket = env.SUPABASE_STORAGE_BUCKET;
  const objectPath = `${vendorId}/${randomUUID()}.${format.ext}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(objectPath, buffer, {
      contentType: format.mimeType,
      cacheControl: '31536000',
      upsert: false,
    });

  if (uploadError) {
    throw new HttpError(500, `Failed to upload product image: ${uploadError.message}`);
  }

  const { data } = supabase.storage.from(bucket).getPublicUrl(objectPath);
  if (!data?.publicUrl) {
    throw new HttpError(500, 'Failed to resolve uploaded image URL');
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

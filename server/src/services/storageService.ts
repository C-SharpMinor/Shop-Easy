import { randomUUID } from 'node:crypto';
import { env } from '../config/env.js';
import { supabase } from '../config/supabase.js';
import { HttpError } from '../middleware/errorHandler.js';

export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_MIMES = ['image/webp', 'image/jpeg', 'image/png'] as const;

export interface DetectedImageFormat {
  mimeType: (typeof ALLOWED_IMAGE_MIMES)[number];
  ext: 'webp' | 'jpg' | 'png';
}

let bucketReadyPromise: Promise<void> | null = null;

/**
 * Validates raw file bytes against JPEG, PNG, and WebP magic headers so
 * non-image payloads cannot bypass MIME-type checks.
 */
export function detectImageFormat(buffer: Buffer): DetectedImageFormat | null {
  if (buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', ext: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', ext: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', ext: 'webp' };
  }

  return null;
}

/**
 * Extracts a Supabase Storage object path ONLY when the URL belongs to this
 * project's configured bucket AND lives strictly under `<vendorId>/`.
 */
export function extractVendorOwnedStoragePath(
  imageUrl: string | null | undefined,
  vendorId: string,
  bucket: string,
  supabaseUrl?: string,
): string | null {
  if (!imageUrl || !vendorId || !bucket) {
    return null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(imageUrl);
  } catch {
    return null;
  }

  if (supabaseUrl) {
    try {
      if (parsedUrl.origin !== new URL(supabaseUrl).origin) {
        return null;
      }
    } catch {
      return null;
    }
  }

  const encodedPrefix = `/storage/v1/object/public/${encodeURIComponent(bucket)}/`;
  const rawPrefix = `/storage/v1/object/public/${bucket}/`;

  let rawRelativePath: string | null = null;
  if (parsedUrl.pathname.startsWith(encodedPrefix)) {
    rawRelativePath = parsedUrl.pathname.slice(encodedPrefix.length);
  } else if (parsedUrl.pathname.startsWith(rawPrefix)) {
    rawRelativePath = parsedUrl.pathname.slice(rawPrefix.length);
  }

  if (!rawRelativePath) {
    return null;
  }

  let relativePath: string;
  try {
    relativePath = decodeURIComponent(rawRelativePath);
  } catch {
    return null;
  }

  if (
    relativePath.includes('..') ||
    relativePath.includes('\\') ||
    relativePath.startsWith('/')
  ) {
    return null;
  }

  const expectedPrefix = `${vendorId}/`;
  if (!relativePath.startsWith(expectedPrefix)) {
    return null;
  }

  const filename = relativePath.slice(expectedPrefix.length);
  if (!filename || filename.includes('/')) {
    return null;
  }

  return relativePath;
}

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

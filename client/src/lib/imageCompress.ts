export const MAX_IMAGE_EDGE = 800;
export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024;
export const MAX_RAW_INPUT_BYTES = 15 * 1024 * 1024;

const HEIC_EXTENSION_REGEX = /\.(heic|heif)$/i;
const SAFE_IMAGE_EXTENSION_REGEX = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

function isHeicFile(file: { name: string; type: string }): boolean {
  const mime = (file.type || '').trim().toLowerCase();
  const name = (file.name || '').trim();
  return mime === 'image/heic' || mime === 'image/heif' || HEIC_EXTENSION_REGEX.test(name);
}

export interface Dimensions {
  width: number;
  height: number;
}

export interface CompressedImageResult {
  file: File;
  width: number;
  height: number;
  originalBytes: number;
  compressedBytes: number;
}

/**
 * Validates file size and format before decoding into memory so oversized
 * camera photos or unsupported HEIC/SVG files fail fast with clear copy.
 */
export function validateImageFileBeforeCompress(file: {
  name: string;
  type: string;
  size: number;
}): void {
  const mime = (file.type || '').trim().toLowerCase();
  const name = (file.name || '').trim();

  if (file.size <= 0) {
    throw new Error('The selected photo file is empty. Please choose another image.');
  }

  if (file.size > MAX_RAW_INPUT_BYTES) {
    throw new Error(
      'This photo is over 15MB and may be too large to process on mobile. Please pick a smaller image.',
    );
  }

  if (mime === 'image/svg+xml' || /\.svg$/i.test(name)) {
    throw new Error('SVG files are not supported. Please choose a JPEG, PNG, or WebP photo.');
  }

  if (mime) {
    if (!mime.startsWith('image/')) {
      throw new Error('Please choose a JPEG, PNG, or WebP photo.');
    }
    return;
  }

  if (!SAFE_IMAGE_EXTENSION_REGEX.test(name)) {
    throw new Error('Please choose a JPEG, PNG, or WebP photo.');
  }
}

/**
 * Computes aspect-preserving target dimensions capped at `maxEdge`
 * without ever upscaling smaller images.
 */
export function computeResizedDimensions(
  width: number,
  height: number,
  maxEdge = MAX_IMAGE_EDGE,
): Dimensions {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width <= 0 || height <= 0) {
    return { width: 1, height: 1 };
  }

  const longest = Math.max(width, height);
  if (longest <= maxEdge) {
    return {
      width: Math.max(1, Math.round(width)),
      height: Math.max(1, Math.round(height)),
    };
  }

  const scale = maxEdge / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  const kb = bytes / 1024;
  if (kb < 1024) {
    return `${Math.round(kb)} KB`;
  }
  return `${(kb / 1024).toFixed(1)} MB`;
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number,
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function loadImageElement(file: File): Promise<{ img: HTMLImageElement; revoke: () => void }> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, revoke: () => URL.revokeObjectURL(objectUrl) });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      if (isHeicFile(file)) {
        reject(
          new Error(
            'This browser could not decode this iPhone HEIC photo directly. Open on iPhone Safari or export it as JPEG/PNG first.',
          ),
        );
        return;
      }
      reject(new Error('Could not read this image file. Try a JPEG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

async function encodeCanvas(canvas: HTMLCanvasElement, quality: number): Promise<Blob> {
  const webpBlob = await canvasToBlob(canvas, 'image/webp', quality);
  if (webpBlob && webpBlob.type === 'image/webp') {
    return webpBlob;
  }

  const jpegBlob = await canvasToBlob(canvas, 'image/jpeg', quality);
  if (jpegBlob) {
    return jpegBlob;
  }

  throw new Error('Could not compress image in this browser.');
}

/**
 * Resizes and compresses a product photo client-side (max 800px edge, WebP/JPEG)
 * before uploading to ShopEasy's backend.
 */
export async function compressProductImage(file: File): Promise<CompressedImageResult> {
  validateImageFileBeforeCompress(file);

  let drawSource: CanvasImageSource;
  let sourceWidth: number;
  let sourceHeight: number;
  let cleanup: (() => void) | undefined;

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      drawSource = bitmap;
      sourceWidth = bitmap.width;
      sourceHeight = bitmap.height;
      cleanup = () => bitmap.close();
    } catch {
      const loaded = await loadImageElement(file);
      drawSource = loaded.img;
      sourceWidth = loaded.img.naturalWidth;
      sourceHeight = loaded.img.naturalHeight;
      cleanup = loaded.revoke;
    }
  } else {
    const loaded = await loadImageElement(file);
    drawSource = loaded.img;
    sourceWidth = loaded.img.naturalWidth;
    sourceHeight = loaded.img.naturalHeight;
    cleanup = loaded.revoke;
  }

  try {
    const target = computeResizedDimensions(sourceWidth, sourceHeight, MAX_IMAGE_EDGE);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;

    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Canvas is unavailable in this browser.');
    }

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(drawSource, 0, 0, target.width, target.height);

    let blob = await encodeCanvas(canvas, 0.82);
    if (blob.size > MAX_UPLOAD_BYTES) {
      blob = await encodeCanvas(canvas, 0.68);
    }
    if (blob.size > MAX_UPLOAD_BYTES) {
      throw new Error('Compressed photo is still larger than 2MB. Please choose a smaller image.');
    }

    const extension = blob.type === 'image/webp' ? '.webp' : '.jpg';
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'product';
    const compressedFile = new File([blob], `${baseName}${extension}`, {
      type: blob.type || 'image/jpeg',
    });

    return {
      file: compressedFile,
      width: target.width,
      height: target.height,
      originalBytes: file.size,
      compressedBytes: compressedFile.size,
    };
  } finally {
    cleanup?.();
  }
}

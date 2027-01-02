export const MAX_IMAGE_UPLOAD_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_MIMES = ['image/webp', 'image/jpeg', 'image/png'] as const;

export interface DetectedImageFormat {
  mimeType: (typeof ALLOWED_IMAGE_MIMES)[number];
  ext: 'webp' | 'jpg' | 'png';
}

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

const PNG_STRIP_CHUNKS = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);

function stripJpegMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 4 || buffer[0] !== 0xff || buffer[1] !== 0xd8) {
    return buffer;
  }

  const kept: Buffer[] = [buffer.subarray(0, 2)];
  let offset = 2;
  let strippedAny = false;

  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      return buffer;
    }

    let markerPos = offset + 1;
    while (markerPos < buffer.length && buffer[markerPos] === 0xff) {
      markerPos += 1;
    }
    if (markerPos >= buffer.length) {
      return buffer;
    }

    const marker = buffer[markerPos];

    // Standalone markers without a 2-byte length (TEM 0x01, RST0..RST7 0xD0..0xD7)
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      kept.push(buffer.subarray(offset, markerPos + 1));
      offset = markerPos + 1;
      continue;
    }

    // SOS (0xDA) or EOI (0xD9): keep remaining compressed entropy-coded scan bytes verbatim
    if (marker === 0xda || marker === 0xd9) {
      kept.push(buffer.subarray(offset));
      return strippedAny ? Buffer.concat(kept) : buffer;
    }

    if (markerPos + 2 >= buffer.length) {
      return buffer;
    }

    const segmentLength = buffer.readUInt16BE(markerPos + 1);
    if (segmentLength < 2 || markerPos + 1 + segmentLength > buffer.length) {
      return buffer;
    }

    const segmentEnd = markerPos + 1 + segmentLength;
    // Strip APP1 (EXIF / GPS / XMP), APP13 (IPTC / Photoshop), and COM (comments)
    const shouldStrip = marker === 0xe1 || marker === 0xed || marker === 0xfe;
    if (shouldStrip) {
      strippedAny = true;
    } else {
      kept.push(buffer.subarray(offset, segmentEnd));
    }

    offset = segmentEnd;
  }

  return strippedAny ? Buffer.concat(kept) : buffer;
}

function stripPngMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 8) {
    return buffer;
  }

  const kept: Buffer[] = [buffer.subarray(0, 8)];
  let offset = 8;
  let strippedAny = false;

  while (offset + 12 <= buffer.length) {
    const dataLength = buffer.readUInt32BE(offset);
    const totalChunkBytes = 12 + dataLength;
    if (offset + totalChunkBytes > buffer.length) {
      return buffer;
    }

    const chunkType = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    if (PNG_STRIP_CHUNKS.has(chunkType)) {
      strippedAny = true;
    } else {
      kept.push(buffer.subarray(offset, offset + totalChunkBytes));
    }

    offset += totalChunkBytes;
    if (chunkType === 'IEND') {
      return strippedAny ? Buffer.concat(kept) : buffer;
    }
  }

  return buffer;
}

function stripWebpMetadata(buffer: Buffer): Buffer {
  if (buffer.length < 12) {
    return buffer;
  }

  const chunks: Buffer[] = [];
  let offset = 12;
  let strippedAny = false;

  while (offset + 8 <= buffer.length) {
    const fourCc = buffer.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const paddedDataSize = chunkSize + (chunkSize % 2);
    const chunkEnd = offset + 8 + paddedDataSize;

    if (chunkEnd > buffer.length) {
      return buffer;
    }

    if (fourCc === 'EXIF' || fourCc === 'XMP ') {
      strippedAny = true;
    } else if (fourCc === 'VP8X' && chunkSize >= 10) {
      const copy = Buffer.from(buffer.subarray(offset, chunkEnd));
      // Clear EXIF (bit 3 = 0x08) and XMP (bit 2 = 0x04) feature flags in VP8X
      copy[8] = copy[8] & ~(0x08 | 0x04);
      chunks.push(copy);
    } else {
      chunks.push(buffer.subarray(offset, chunkEnd));
    }

    offset = chunkEnd;
  }

  if (!strippedAny) {
    return buffer;
  }

  const bodySize = 4 + chunks.reduce((sum, part) => sum + part.length, 0);
  const header = Buffer.alloc(12);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(bodySize, 4);
  header.write('WEBP', 8, 'ascii');

  return Buffer.concat([header, ...chunks]);
}

/**
 * Strips camera EXIF (including GPS coordinates), XMP, IPTC, and text comment
 * metadata chunks from validated JPEG, PNG, and WebP buffers before storage.
 */
export function stripImageMetadata(buffer: Buffer, format: DetectedImageFormat): Buffer {
  switch (format.ext) {
    case 'jpg':
      return stripJpegMetadata(buffer);
    case 'png':
      return stripPngMetadata(buffer);
    case 'webp':
      return stripWebpMetadata(buffer);
  }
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

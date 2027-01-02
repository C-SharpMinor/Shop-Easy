import fs from 'node:fs';
import path from 'node:path';
import { formatNaira } from '../../../shared/formatNaira.js';
import {
  detectImageFormat,
  type DetectedImageFormat,
  MAX_IMAGE_UPLOAD_BYTES,
} from '../lib/imageFormat.js';
import {
  isHttpImageUrl,
  type ValidatedVendorSeed,
} from '../schemas/seedVendorSchemas.js';

export interface ParsedSeedCliArgs {
  targets: string[];
  dryRun: boolean;
  replaceProducts: boolean;
  baseUrl?: string;
  help: boolean;
}

export interface SeedExecutionOptions {
  baseDir: string;
  replaceProducts?: boolean;
  dryRun?: boolean;
  baseUrl?: string;
}

export interface SeedVendorResult {
  slug: string;
  name: string;
  pin: string;
  dryRun: boolean;
  insertedCount: number;
  updatedCount: number;
  removedCount: number;
  uploadedImagesCount: number;
  productCount: number;
  minPrice: number;
  maxPrice: number;
  storefrontUrl: string;
  adminUrl: string;
}

export function parseSeedCliArgs(argv: string[]): ParsedSeedCliArgs {
  const result: ParsedSeedCliArgs = {
    targets: [],
    dryRun: false,
    replaceProducts: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === '--') {
      continue;
    }

    if (token === '--help' || token === '-h') {
      result.help = true;
      continue;
    }

    if (token === '--dry-run') {
      result.dryRun = true;
      continue;
    }

    if (token === '--replace-products') {
      result.replaceProducts = true;
      continue;
    }

    if (token.startsWith('--base-url=')) {
      const value = token.slice('--base-url='.length).trim();
      if (!value) {
        throw new Error('--base-url requires a non-empty URL value');
      }
      result.baseUrl = value;
      continue;
    }

    if (token === '--base-url') {
      const next = argv[i + 1]?.trim();
      if (!next || next.startsWith('-')) {
        throw new Error('--base-url requires a URL argument (e.g. --base-url https://shopeasy.app)');
      }
      result.baseUrl = next;
      i += 1;
      continue;
    }

    if (token.startsWith('-')) {
      throw new Error(`Unknown CLI flag: ${token}`);
    }

    result.targets.push(token);
  }

  return result;
}

export function resolveTargetPath(
  rawTarget: string,
  initCwd: string | undefined = process.env.INIT_CWD,
  cwd: string = process.cwd(),
): string {
  if (path.isAbsolute(rawTarget)) {
    return rawTarget;
  }

  if (initCwd) {
    const fromInit = path.resolve(initCwd, rawTarget);
    if (fs.existsSync(fromInit)) {
      return fromInit;
    }
  }

  return path.resolve(cwd, rawTarget);
}

export function discoverSeedJsonFiles(
  targets: string[],
  initCwd: string | undefined = process.env.INIT_CWD,
  cwd: string = process.cwd(),
): string[] {
  const discovered: string[] = [];
  const seen = new Set<string>();

  for (const rawTarget of targets) {
    const resolved = resolveTargetPath(rawTarget, initCwd, cwd);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Seed path not found: ${rawTarget} (resolved to ${resolved})`);
    }

    const stat = fs.statSync(resolved);
    if (stat.isDirectory()) {
      const entries = fs
        .readdirSync(resolved, { withFileTypes: true })
        .filter(
          (entry) =>
            entry.isFile() &&
            !entry.name.startsWith('.') &&
            entry.name.toLowerCase().endsWith('.json') &&
            entry.name.toLowerCase() !== 'sample-vendor.json',
        )
        .map((entry) => path.join(resolved, entry.name))
        .sort((a, b) => a.localeCompare(b));

      if (entries.length === 0) {
        throw new Error(
          `Directory contains no vendor .json seed files (sample-vendor.json is skipped during directory runs): ${rawTarget}`,
        );
      }

      for (const filePath of entries) {
        if (!seen.has(filePath)) {
          seen.add(filePath);
          discovered.push(filePath);
        }
      }
      continue;
    }

    if (!stat.isFile()) {
      throw new Error(`Seed target is neither a file nor directory: ${rawTarget}`);
    }

    if (!resolved.toLowerCase().endsWith('.json')) {
      throw new Error(`Seed file must end with .json: ${rawTarget}`);
    }

    if (!seen.has(resolved)) {
      seen.add(resolved);
      discovered.push(resolved);
    }
  }

  return discovered;
}

export function validateLocalImageFile(filePath: string): {
  buffer: Buffer;
  format: DetectedImageFormat;
} {
  if (!fs.existsSync(filePath)) {
    throw new Error(`Local image file not found: ${filePath}`);
  }

  const stat = fs.statSync(filePath);
  if (!stat.isFile()) {
    throw new Error(`Local image path is not a file: ${filePath}`);
  }

  if (stat.size === 0) {
    throw new Error(`Local image file is empty: ${filePath}`);
  }

  if (stat.size > MAX_IMAGE_UPLOAD_BYTES) {
    throw new Error(
      `Local image file exceeds 2MB limit (${(stat.size / (1024 * 1024)).toFixed(2)}MB): ${filePath}`,
    );
  }

  const buffer = fs.readFileSync(filePath);
  const format = detectImageFormat(buffer);
  if (!format) {
    throw new Error(`Unsupported local image format (expected JPEG, PNG, or WebP): ${filePath}`);
  }

  return { buffer, format };
}

function resolveBaseUrl(explicitBaseUrl?: string): string {
  const candidate =
    explicitBaseUrl?.trim() ||
    process.env.CLIENT_URL?.split(',')[0]?.trim() ||
    'http://localhost:5173';
  return candidate.replace(/\/+$/, '');
}

export function formatOutreachSummary(result: SeedVendorResult): string {
  const headerTag = result.dryRun ? ' [DRY RUN]' : '';
  const priceRange =
    result.minPrice === result.maxPrice
      ? formatNaira(result.minPrice)
      : `${formatNaira(result.minPrice)} – ${formatNaira(result.maxPrice)}`;

  const syncLine = result.dryRun
    ? `Products:       ${result.productCount} validated (${priceRange})`
    : `Products:       ${result.insertedCount} inserted, ${result.updatedCount} updated${
        result.removedCount > 0 ? `, ${result.removedCount} removed` : ''
      } (${priceRange})`;

  const lines = [
    `━━ ${result.name} (/${result.slug})${headerTag}`,
    `Storefront URL: ${result.storefrontUrl}`,
    `Admin URL:      ${result.adminUrl}`,
    `Admin PIN:      ${result.pin}`,
    syncLine,
  ];

  if (result.uploadedImagesCount > 0) {
    lines.push(
      result.dryRun
        ? `Local images:   ${result.uploadedImagesCount} validated for Supabase Storage upload`
        : `Local images:   ${result.uploadedImagesCount} uploaded to Supabase Storage`,
    );
  }

  return lines.join('\n');
}

export async function seedVendorRecord(
  seed: ValidatedVendorSeed,
  options: SeedExecutionOptions,
): Promise<SeedVendorResult> {
  const dryRun = Boolean(options.dryRun);
  const replaceProducts = Boolean(options.replaceProducts);
  const baseUrl = resolveBaseUrl(options.baseUrl);

  const prices = seed.products.map((product) => product.price_ngn);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const storefrontUrl = `${baseUrl}/${seed.slug}`;
  const adminUrl = `${baseUrl}/${seed.slug}/admin/login`;

  // Pre-validate all local image files before mutating Supabase so partial failures are avoided
  let localImageCount = 0;
  const validatedLocalImages = new Map<string, Buffer>();

  const prevalidateImageRef = (rawRef: string | null): void => {
    if (!rawRef || isHttpImageUrl(rawRef)) {
      return;
    }
    const resolvedPath = path.isAbsolute(rawRef)
      ? rawRef
      : path.resolve(options.baseDir, rawRef);
    if (!validatedLocalImages.has(resolvedPath)) {
      const { buffer } = validateLocalImageFile(resolvedPath);
      validatedLocalImages.set(resolvedPath, buffer);
    }
    localImageCount += 1;
  };

  prevalidateImageRef(seed.logo_url);
  for (const product of seed.products) {
    prevalidateImageRef(product.image_url);
  }

  if (dryRun) {
    return {
      slug: seed.slug,
      name: seed.name,
      pin: seed.admin_pin,
      dryRun: true,
      insertedCount: 0,
      updatedCount: 0,
      removedCount: 0,
      uploadedImagesCount: localImageCount,
      productCount: seed.products.length,
      minPrice,
      maxPrice,
      storefrontUrl,
      adminUrl,
    };
  }

  const [{ default: bcrypt }, { supabase }, { uploadVendorImage, removeVendorOwnedImage }] =
    await Promise.all([
      import('bcryptjs'),
      import('../config/supabase.js'),
      import('./storageService.js'),
    ]);

  const { data: existingVendor, error: existingVendorError } = await supabase
    .from('vendors')
    .select('id, logo_url')
    .eq('slug', seed.slug)
    .maybeSingle();

  if (existingVendorError) {
    throw new Error(
      `Failed to inspect existing vendor "${seed.slug}": ${existingVendorError.message}`,
    );
  }

  const previousLogoUrl =
    typeof existingVendor?.logo_url === 'string' ? existingVendor.logo_url : null;

  const adminPinHash = await bcrypt.hash(seed.admin_pin, 12);
  const logoIsLocal = Boolean(seed.logo_url && !isHttpImageUrl(seed.logo_url));
  const initialLogoValue = logoIsLocal ? previousLogoUrl : seed.logo_url;

  const { data: vendorRow, error: vendorError } = await supabase
    .from('vendors')
    .upsert(
      {
        slug: seed.slug,
        name: seed.name,
        whatsapp_number: seed.whatsapp_number,
        accent_color: seed.accent_color,
        logo_url: initialLogoValue,
        delivery_zones: seed.delivery_zones,
        bank_details: seed.bank_details,
        order_notes_placeholder: seed.order_notes_placeholder,
        admin_pin_hash: adminPinHash,
      },
      { onConflict: 'slug' },
    )
    .select('id, slug, name')
    .single();

  if (vendorError || !vendorRow) {
    throw new Error(`Failed to upsert vendor "${seed.slug}": ${vendorError?.message ?? 'Unknown error'}`);
  }

  const vendorId = String(vendorRow.id);
  let uploadedImagesCount = 0;

  const resolveForVendor = async (rawRef: string | null): Promise<string | null> => {
    if (!rawRef) {
      return null;
    }
    if (isHttpImageUrl(rawRef)) {
      return rawRef;
    }
    const resolvedPath = path.isAbsolute(rawRef)
      ? rawRef
      : path.resolve(options.baseDir, rawRef);
    const buffer = validatedLocalImages.get(resolvedPath);
    if (!buffer) {
      throw new Error(`Internal seeder error: missing prevalidated buffer for ${resolvedPath}`);
    }
    const uploadedUrl = await uploadVendorImage(vendorId, buffer);
    uploadedImagesCount += 1;
    return uploadedUrl;
  };

  if (logoIsLocal) {
    const uploadedLogoUrl = await resolveForVendor(seed.logo_url);
    const { error: logoUpdateError } = await supabase
      .from('vendors')
      .update({ logo_url: uploadedLogoUrl })
      .eq('id', vendorId);

    if (logoUpdateError) {
      throw new Error(`Failed to save uploaded logo for "${seed.slug}": ${logoUpdateError.message}`);
    }
    if (previousLogoUrl && previousLogoUrl !== uploadedLogoUrl) {
      await removeVendorOwnedImage(vendorId, previousLogoUrl);
    }
  } else if (previousLogoUrl && previousLogoUrl !== seed.logo_url) {
    await removeVendorOwnedImage(vendorId, previousLogoUrl);
  }

  const { data: existingProducts, error: fetchError } = await supabase
    .from('products')
    .select('id, name, image_url')
    .eq('vendor_id', vendorId);

  if (fetchError) {
    throw new Error(`Failed to load existing products for "${seed.slug}": ${fetchError.message}`);
  }

  const existingByLowerName = new Map<string, { id: string; image_url: string | null }>(
    (existingProducts ?? []).map((row) => [
      String(row.name).trim().toLowerCase(),
      {
        id: String(row.id),
        image_url: typeof row.image_url === 'string' ? row.image_url : null,
      },
    ]),
  );

  const seededLowerNames = new Set<string>();
  let insertedCount = 0;
  let updatedCount = 0;

  for (const product of seed.products) {
    const normalizedName = product.name.trim().toLowerCase();
    seededLowerNames.add(normalizedName);

    const existing = existingByLowerName.get(normalizedName);
    const finalImageUrl = await resolveForVendor(product.image_url);

    if (existing) {
      const { error: updateError } = await supabase
        .from('products')
        .update({
          name: product.name,
          category: product.category,
          price_ngn: product.price_ngn,
          image_url: finalImageUrl,
          in_stock: product.in_stock,
          sort_order: product.sort_order,
        })
        .eq('id', existing.id)
        .eq('vendor_id', vendorId);

      if (updateError) {
        throw new Error(`Failed to update product "${product.name}": ${updateError.message}`);
      }

      if (existing.image_url && existing.image_url !== finalImageUrl) {
        await removeVendorOwnedImage(vendorId, existing.image_url);
      }

      updatedCount += 1;
    } else {
      const { error: insertError } = await supabase.from('products').insert({
        vendor_id: vendorId,
        name: product.name,
        category: product.category,
        price_ngn: product.price_ngn,
        image_url: finalImageUrl,
        in_stock: product.in_stock,
        sort_order: product.sort_order,
      });

      if (insertError) {
        throw new Error(`Failed to insert product "${product.name}": ${insertError.message}`);
      }

      insertedCount += 1;
    }
  }

  let removedCount = 0;
  if (replaceProducts) {
    const orphans = (existingProducts ?? []).filter(
      (row) => !seededLowerNames.has(String(row.name).trim().toLowerCase()),
    );

    if (orphans.length > 0) {
      const orphanIds = orphans.map((row) => String(row.id));
      const { error: deleteError } = await supabase
        .from('products')
        .delete()
        .eq('vendor_id', vendorId)
        .in('id', orphanIds);

      if (deleteError) {
        throw new Error(`Failed to prune removed products for "${seed.slug}": ${deleteError.message}`);
      }

      for (const orphan of orphans) {
        const oldUrl = typeof orphan.image_url === 'string' ? orphan.image_url : null;
        if (oldUrl) {
          await removeVendorOwnedImage(vendorId, oldUrl);
        }
      }
      removedCount = orphans.length;
    }
  }

  return {
    slug: String(vendorRow.slug),
    name: String(vendorRow.name),
    pin: seed.admin_pin,
    dryRun: false,
    insertedCount,
    updatedCount,
    removedCount,
    uploadedImagesCount,
    productCount: seed.products.length,
    minPrice,
    maxPrice,
    storefrontUrl,
    adminUrl,
  };
}

import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import { ZodError } from 'zod';
import { seedFileSchema, type ValidatedVendorSeed } from '../schemas/seedVendorSchemas.js';
import {
  discoverSeedJsonFiles,
  formatOutreachSummary,
  parseSeedCliArgs,
  seedVendorRecord,
  type SeedVendorResult,
} from '../services/vendorSeederService.js';

dotenv.config();

const USAGE_TEXT = `
ShopEasy CLI Vendor Seeder (JSON -> Supabase)

Usage:
  npm run seed:vendor -- <file-or-dir> [more-files...] [options]

Options:
  --dry-run            Validate JSON & local images without writing to Supabase
  --replace-products   Remove existing DB products not present in the seed JSON
  --base-url <url>     Base storefront URL for printed links (defaults to CLIENT_URL)
  -h, --help           Show this help message

Examples:
  npm run seed:vendor -- server/seeds/sample-vendor.json --dry-run
  npm run seed:vendor -- server/seeds/sample-vendor.json
  npm run seed:vendor -- server/seeds/ --base-url https://shopeasy.vercel.app
`.trim();

function formatZodIssues(err: ZodError): string {
  return err.issues
    .map((issue) => {
      const pathLabel = issue.path.length > 0 ? issue.path.map(String).join('.') : '(root)';
      return `  - ${pathLabel}: ${issue.message}`;
    })
    .join('\n');
}

function loadAndValidateSeedFile(filePath: string): ValidatedVendorSeed[] {
  const rawText = fs.readFileSync(filePath, 'utf8');

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    const detail = err instanceof Error ? err.message : String(err);
    throw new Error(`Invalid JSON in ${filePath}: ${detail}`);
  }

  try {
    return seedFileSchema.parse(parsedJson);
  } catch (err) {
    if (err instanceof ZodError) {
      throw new Error(`Validation failed for ${filePath}:\n${formatZodIssues(err)}`);
    }
    throw err;
  }
}

async function runCli(): Promise<void> {
  const args = parseSeedCliArgs(process.argv.slice(2));

  if (args.help || args.targets.length === 0) {
    console.log(USAGE_TEXT);
    process.exit(args.help ? 0 : 1);
  }

  const files = discoverSeedJsonFiles(args.targets);
  const batches: Array<{ filePath: string; vendors: ValidatedVendorSeed[] }> = [];

  // Validate all JSON files upfront before mutating Supabase
  for (const filePath of files) {
    const vendors = loadAndValidateSeedFile(filePath);
    batches.push({ filePath, vendors });
  }

  const totalVendors = batches.reduce((sum, batch) => sum + batch.vendors.length, 0);
  console.log(
    `${args.dryRun ? '[DRY RUN] ' : ''}Processing ${totalVendors} vendor${
      totalVendors === 1 ? '' : 's'
    } from ${files.length} file${files.length === 1 ? '' : 's'}...`,
  );
  console.log('');

  const results: SeedVendorResult[] = [];

  for (const batch of batches) {
    const baseDir = path.dirname(batch.filePath);
    for (const vendorSeed of batch.vendors) {
      const result = await seedVendorRecord(vendorSeed, {
        baseDir,
        replaceProducts: args.replaceProducts,
        dryRun: args.dryRun,
        baseUrl: args.baseUrl,
      });
      results.push(result);
      console.log(formatOutreachSummary(result));
      console.log('');
    }
  }

  const verb = args.dryRun ? 'Validated' : 'Seeded';
  console.log(
    `Done. ${verb} ${results.length} store${results.length === 1 ? '' : 's'} cleanly.`,
  );
}

runCli().catch((err) => {
  console.error('');
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});

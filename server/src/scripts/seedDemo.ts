import bcrypt from 'bcryptjs';
import { formatNaira } from '../../../shared/formatNaira.js';
import type { DeliveryZone } from '../../../shared/types.js';
import { supabase } from '../config/supabase.js';

interface DemoProductSeed {
  name: string;
  category: string;
  price_ngn: number;
  image_url: string | null;
  in_stock: boolean;
  sort_order: number;
}

const DEMO_PIN = '123456';

const DEMO_VENDOR = {
  slug: 'demo-scents',
  name: 'Velour Scents Lagos',
  whatsapp_number: '2348091234567',
  accent_color: '#111827',
  logo_url: null as string | null,
  delivery_zones: [
    { label: 'Pickup (Lekki Phase 1)', fee: 0 },
    { label: 'Lekki / Ikoyi / VI', fee: 3500 },
    { label: 'Yaba / Surulere / Ikeja', fee: 4500 },
    { label: 'Ajah / Sangotedo', fee: 5000 },
    { label: 'Outside Lagos (Waybill)', fee: 7500 },
  ] satisfies DeliveryZone[],
  bank_details: 'GTBank · 0123456789 · Velour Scents Nigeria',
  order_notes_placeholder: 'Preferred delivery time, gift note, or scent preference',
};

const DEMO_PRODUCTS: DemoProductSeed[] = [
  {
    name: 'Oud Royale 100ml EDP',
    category: 'Eau de Parfum',
    price_ngn: 45000,
    image_url:
      'https://images.unsplash.com/photo-1594035910387-fea47794261f?auto=format&fit=crop&w=600&q=80',
    in_stock: true,
    sort_order: 1,
  },
  {
    name: 'Amber Vanilla Reserve 100ml',
    category: 'Eau de Parfum',
    price_ngn: 38500,
    image_url:
      'https://images.unsplash.com/photo-1541643600914-78b084683601?auto=format&fit=crop&w=600&q=80',
    in_stock: true,
    sort_order: 2,
  },
  {
    name: 'Velvet Rose & Saffron Oil 12ml',
    category: 'Perfume Oils',
    price_ngn: 12500,
    image_url:
      'https://images.unsplash.com/photo-1615634260167-c8cdede054de?auto=format&fit=crop&w=600&q=80',
    in_stock: true,
    sort_order: 3,
  },
  {
    name: 'White Musk Concentrated Oil 12ml',
    category: 'Perfume Oils',
    price_ngn: 10000,
    image_url:
      'https://images.unsplash.com/photo-1592945403244-b3fbafd7f539?auto=format&fit=crop&w=600&q=80',
    in_stock: true,
    sort_order: 4,
  },
  {
    name: 'Citrus Neroli Everyday Mist 200ml',
    category: 'Body Mists',
    price_ngn: 16500,
    image_url:
      'https://images.unsplash.com/photo-1588405748880-12d1d2a59f75?auto=format&fit=crop&w=600&q=80',
    in_stock: true,
    sort_order: 5,
  },
  {
    name: 'Coconut & Cashmere Body Mist 200ml',
    category: 'Body Mists',
    price_ngn: 15000,
    image_url:
      'https://images.unsplash.com/photo-1619994403073-2cec844b8e63?auto=format&fit=crop&w=600&q=80',
    in_stock: false,
    sort_order: 6,
  },
  {
    name: 'Lagos Nights Discovery Trio (3×15ml)',
    category: 'Gift Sets',
    price_ngn: 28000,
    image_url:
      'https://images.unsplash.com/photo-1523293182086-7651a899d37f?auto=format&fit=crop&w=600&q=80',
    in_stock: true,
    sort_order: 7,
  },
  {
    name: 'Signature Luxury Gift Box (EDP + Oil)',
    category: 'Gift Sets',
    price_ngn: 55000,
    image_url:
      'https://images.unsplash.com/photo-1585386959984-a4155224a1ad?auto=format&fit=crop&w=600&q=80',
    in_stock: false,
    sort_order: 8,
  },
];

async function seedDemoStore() {
  console.log('Seeding ShopEasy demo store (/demo-scents)...');

  const adminPinHash = await bcrypt.hash(DEMO_PIN, 10);

  const { data: vendor, error: vendorError } = await supabase
    .from('vendors')
    .upsert(
      {
        ...DEMO_VENDOR,
        admin_pin_hash: adminPinHash,
      },
      { onConflict: 'slug' },
    )
    .select('id, slug, name')
    .single();

  if (vendorError || !vendor) {
    console.error(`Full Error:`, vendorError)
    throw new Error(`Failed to upsert demo vendor: ${vendorError?.message ?? 'Unknown error'}`);
  }

  const { data: existingProducts, error: fetchError } = await supabase
    .from('products')
    .select('id, name')
    .eq('vendor_id', vendor.id);

  if (fetchError) {
    throw new Error(`Failed to fetch existing products: ${fetchError.message}`);
  }

  const existingByName = new Map<string, string>(
    (existingProducts ?? []).map((p) => [String(p.name), String(p.id)]),
  );

  let insertedCount = 0;
  let updatedCount = 0;

  for (const product of DEMO_PRODUCTS) {
    const existingId = existingByName.get(product.name);
    if (existingId) {
      const { error: updateError } = await supabase
        .from('products')
        .update({
          category: product.category,
          price_ngn: product.price_ngn,
          image_url: product.image_url,
          in_stock: product.in_stock,
          sort_order: product.sort_order,
        })
        .eq('id', existingId)
        .eq('vendor_id', vendor.id);

      if (updateError) {
        throw new Error(`Failed to update product "${product.name}": ${updateError.message}`);
      }
      updatedCount += 1;
    } else {
      const { error: insertError } = await supabase.from('products').insert({
        vendor_id: vendor.id,
        ...product,
      });

      if (insertError) {
        throw new Error(`Failed to insert product "${product.name}": ${insertError.message}`);
      }
      insertedCount += 1;
    }
  }

  const lowestPrice = Math.min(...DEMO_PRODUCTS.map((p) => p.price_ngn));
  const highestPrice = Math.max(...DEMO_PRODUCTS.map((p) => p.price_ngn));

  console.log('');
  console.log(`Seeded vendor: ${vendor.name} (/${vendor.slug})`);
  console.log(`Products: ${insertedCount} inserted, ${updatedCount} updated (${formatNaira(lowestPrice)} – ${formatNaira(highestPrice)})`);
  console.log(`Admin PIN: ${DEMO_PIN}`);
  console.log(`Storefront URL: /${vendor.slug}`);
  console.log(`Admin URL:      /${vendor.slug}/admin/login`);
}

seedDemoStore().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});

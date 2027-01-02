import dotenv from 'dotenv';
import { createVendorSeedSchema } from '../schemas/seedVendorSchemas.js';
import { formatOutreachSummary, seedVendorRecord } from '../services/vendorSeederService.js';

dotenv.config();

const demoVendorSeedSchema = createVendorSeedSchema({ allowWeakPin: true });

const DEMO_STORE_SEED = demoVendorSeedSchema.parse({
  slug: 'demo-scents',
  name: 'Velour Scents Lagos',
  whatsapp_number: '2348091234567',
  admin_pin: '123456',
  accent_color: '#111827',
  logo_url: null,
  delivery_zones: [
    { label: 'Pickup (Lekki Phase 1)', fee: 0 },
    { label: 'Lekki / Ikoyi / VI', fee: 3500 },
    { label: 'Yaba / Surulere / Ikeja', fee: 4500 },
    { label: 'Ajah / Sangotedo', fee: 5000 },
    { label: 'Outside Lagos (Waybill)', fee: 7500 },
  ],
  bank_details: 'GTBank · 0123456789 · Velour Scents Nigeria',
  order_notes_placeholder: 'Preferred delivery time, gift note, or scent preference',
  products: [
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
  ],
});

async function seedDemoStore(): Promise<void> {
  console.log('Seeding ShopEasy demo store (/demo-scents)...');
  console.log('');

  const result = await seedVendorRecord(DEMO_STORE_SEED, {
    baseDir: process.cwd(),
  });

  console.log(formatOutreachSummary(result));
}

seedDemoStore().catch((err) => {
  console.error('Seed failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});

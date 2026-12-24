import 'dotenv/config';
import { randomBytes, scrypt as scryptCallback } from 'node:crypto';
import { promisify } from 'node:util';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';

const scrypt = promisify(scryptCallback);

async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString('hex');
  const derived = (await scrypt(password, salt, 64)) as Buffer;
  return `scrypt:${salt}:${derived.toString('hex')}`;
}

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl || databaseUrl.includes('ep-example')) {
  throw new Error(
    'DATABASE_URL is not set to a real Neon PostgreSQL URL. Copy Backend/.env.example to Backend/.env and add your connection string.',
  );
}

const adapter = new PrismaPg({ connectionString: databaseUrl });
const prisma = new PrismaClient({ adapter });

const DEMO_PRICE_UPDATED_AT = new Date('2026-12-24T00:00:00.000Z');

// Seeded media hosted permanently on Cloudinary (cloud: vmhpsvzq).
const IMG = {
  cement: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140108/waga-quote/seed/products/cement-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140109/waga-quote/seed/products/cement-2.jpg',
  ],
  rebar: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140110/waga-quote/seed/products/rebar-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140111/waga-quote/seed/products/rebar-2.jpg',
  ],
  blocks: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140112/waga-quote/seed/products/blocks-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140112/waga-quote/seed/products/blocks-2.jpg',
  ],
  aggregates: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140113/waga-quote/seed/products/aggregates-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140109/waga-quote/seed/products/cement-2.jpg',
  ],
  hardware: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140114/waga-quote/seed/products/hardware-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140115/waga-quote/seed/products/hardware-2.jpg',
  ],
  roofing: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140116/waga-quote/seed/products/roofing-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140116/waga-quote/seed/products/roofing-2.jpg',
  ],
  paint: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140117/waga-quote/seed/products/paint-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140118/waga-quote/seed/products/paint-2.jpg',
  ],
  yard: [
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140119/waga-quote/seed/yards/yard-1.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140120/waga-quote/seed/yards/yard-2.jpg',
    'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140121/waga-quote/seed/yards/yard-3.jpg',
  ],
};

const SEED_PLANS = [
  {
    tier: 'STARTER' as const,
    name: 'Starter',
    tagline: 'Get online fast with verified AI quoting for your yard.',
    priceMonthly: 0,
    maxProducts: 25,
    maxQuotesMo: 100,
    searchRankPct: 100,
    isPopular: false,
    features: [
      'Up to 25 catalog products with stock status',
      '100 AI quotes / month (Amharic & English)',
      'Standard placement in product search results',
      'Dedicated shop link & order approval dashboard',
    ],
  },
  {
    tier: 'PRO' as const,
    name: 'Pro Supplier',
    tagline: 'Rank in the Top 25% & get unlimited AI text + voice quotes.',
    priceMonthly: 1500,
    maxProducts: 500,
    maxQuotesMo: -1,
    searchRankPct: 25,
    isPopular: true,
    features: [
      'Unlimited AI text & voice quotes every month',
      'Boosted into the Top 25% of buyer product searches',
      'Up to 500 products with SKU & live stock tracking',
      'Add multiple shops under one owner account',
      'Logo, yard photos, map pin & verified badge',
    ],
  },
  {
    tier: 'ENTERPRISE' as const,
    name: 'Enterprise Yard',
    tagline: 'Own the Top 10% spot for every construction material search.',
    priceMonthly: 4500,
    maxProducts: -1,
    maxQuotesMo: -1,
    searchRankPct: 10,
    isPopular: false,
    features: [
      'Unlimited products & unlimited AI text + voice quotes',
      'Pinned in the Top 10% of every buyer search',
      'Unlimited shops managed from one sidebar dashboard',
      'Priority onboarding, custom aliases & analytics',
      'Chapa verified supplier seal & dedicated support',
    ],
  },
];

interface ShopSeedDef {
  slug: string;
  name: string;
  nameAm: string;
  description: string;
  location: string;
  address: string;
  latitude: number;
  longitude: number;
  deliveryFee: number | null;
  deliveryNote: string;
  planTier: 'STARTER' | 'PRO' | 'ENTERPRISE';
  loginUsername: string;
  logoUrl: string;
  priceFactor: number;
}

const SEED_SHOPS: ShopSeedDef[] = [
  {
    slug: 'addis-build-supply',
    name: 'Addis Build Supply',
    nameAm: 'አዲስ ቢልድ ሰፕላይ',
    description:
      'Premier supplier of Dangote & Derba cement, deformed rebar, HCB blocks, river sand, and crushed gravel at Megenagna.',
    location: 'Megenagna, Addis Ababa',
    address: 'Megenagna Square, Bole Sub-City, Addis Ababa',
    latitude: 9.0192,
    longitude: 38.8015,
    deliveryFee: null,
    deliveryNote: 'Delivery fee is confirmed by the shop owner based on distance in Addis Ababa.',
    planTier: 'ENTERPRISE',
    loginUsername: 'addisbuild-1001',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140121/waga-quote/seed/logos/logo-addis-build-supply.png',
    priceFactor: 1.0,
  },
  {
    slug: 'kality-mega-cement',
    name: 'Kality Mega Cement & Steel',
    nameAm: 'ቃሊቲ ሜጋ ሲሚንቶ እና ብረት',
    description:
      'Wholesale cement and steel yard right on the Kality ring road with direct factory trucks and bulk site delivery.',
    location: 'Kality, Addis Ababa',
    address: 'Akaki Kality Ring Road, near Kality Total, Addis Ababa',
    latitude: 8.9182,
    longitude: 38.7615,
    deliveryFee: 1200,
    deliveryNote: 'Flat 1,200 ETB within Akaki Kality & Jemo; other areas confirmed.',
    planTier: 'ENTERPRISE',
    loginUsername: 'kalitymega-1002',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140122/waga-quote/seed/logos/logo-kality-mega-cement.png',
    priceFactor: 0.96,
  },
  {
    slug: 'kality-crown-materials',
    name: 'Kality Crown Construction Supply',
    nameAm: 'ቃሊቲ ክራውን ግንባታ እቃዎች',
    description:
      'Stocked daily with OPC/PPC cement, 8–16mm deformed steel bars, hollow blocks, and aggregates for contractors in South Addis.',
    location: 'Kality, Addis Ababa',
    address: 'Kality Gabriel Road, Block 4, Addis Ababa',
    latitude: 8.9265,
    longitude: 38.758,
    deliveryFee: 950,
    deliveryNote: 'Same-day truck dispatch inside Kality for orders before 2 PM.',
    planTier: 'PRO',
    loginUsername: 'kalitycrown-1003',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140123/waga-quote/seed/logos/logo-kality-crown-materials.png',
    priceFactor: 0.98,
  },
  {
    slug: 'bole-prime-hardware',
    name: 'Bole Prime Hardware & Yard',
    nameAm: 'ቦሌ ፕራይም ሃርድዌር',
    description:
      'Fast-delivery supplier serving Bole, Gerji, and Ayat projects with Dangote cement, rebar, paints, and roofing sheets.',
    location: 'Bole, Addis Ababa',
    address: 'Bole Brass Road, near Edna Mall, Addis Ababa',
    latitude: 8.995,
    longitude: 38.7892,
    deliveryFee: 1500,
    deliveryNote: '1,500 ETB flat within Bole Sub-City.',
    planTier: 'PRO',
    loginUsername: 'boleprime-1004',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140124/waga-quote/seed/logos/logo-bole-prime-hardware.png',
    priceFactor: 1.03,
  },
  {
    slug: 'merkato-abebe-sons',
    name: 'Abebe & Sons Building Materials',
    nameAm: 'አበበ እና ልጆች የግንባታ ዕቃዎች',
    description:
      'Family-owned Merkato depot supplying retail & wholesale cement, iron sheets (korkoro), nails, binding wire, and rebar.',
    location: 'Merkato, Addis Ababa',
    address: 'Gojjam Berenda, Merkato, Addis Ababa',
    latitude: 9.0321,
    longitude: 38.7376,
    deliveryFee: null,
    deliveryNote: 'Delivery price depends on load size and destination; owner confirms.',
    planTier: 'PRO',
    loginUsername: 'abebesons-1005',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140125/waga-quote/seed/logos/logo-merkato-abebe-sons.png',
    priceFactor: 0.99,
  },
  {
    slug: 'cmc-ayat-builders-hub',
    name: 'CMC Ayat Builders Hub',
    nameAm: 'ሲኤምሲ አያት ቢልደርስ ሃብ',
    description:
      'Complete structural and finishing materials yard serving CMC, Ayat, Summit, and Tafo residential builders.',
    location: 'CMC, Addis Ababa',
    address: 'CMC Michael Road, next to Ayat Roundabout, Addis Ababa',
    latitude: 9.0209,
    longitude: 38.8473,
    deliveryFee: 1100,
    deliveryNote: '1,100 ETB flat delivery across CMC, Ayat, and Summit.',
    planTier: 'PRO',
    loginUsername: 'cmchub-1006',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140126/waga-quote/seed/logos/logo-cmc-ayat-builders-hub.png',
    priceFactor: 1.01,
  },
  {
    slug: 'jemo-south-depot',
    name: 'Jemo South Cement Depot',
    nameAm: 'ጀሞ ሳውዝ ሲሚንቶ ዴፖ',
    description:
      'Neighborhood yard for Jemo 1–3 and Lebu sites with competitive cement, sand, gravel, and HCB block pricing.',
    location: 'Jemo, Addis Ababa',
    address: 'Jemo 1 Roundabout, Nifas Silk-Lafto, Addis Ababa',
    latitude: 8.9603,
    longitude: 38.7168,
    deliveryFee: 850,
    deliveryNote: '850 ETB inside Jemo & Lebu; pickup available daily.',
    planTier: 'STARTER',
    loginUsername: 'jemosouth-1007',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140127/waga-quote/seed/logos/logo-jemo-south-depot.png',
    priceFactor: 0.97,
  },
  {
    slug: 'sarbet-apex-steel',
    name: 'Sarbet Apex Steel & Blocks',
    nameAm: 'ሳርቤት አፔክስ ብረት እና ብሎኬት',
    description:
      'Reliable supplier for Bisrate Gabriel, Sarbet, and Old Airport renovations with quality rebar and concrete blocks.',
    location: 'Sarbet, Addis Ababa',
    address: 'Sarbet Square, near Pushkin Road, Addis Ababa',
    latitude: 9.0009,
    longitude: 38.7372,
    deliveryFee: 1400,
    deliveryNote: '1,400 ETB within Nifas Silk & Lideta.',
    planTier: 'STARTER',
    loginUsername: 'sarbetapex-1008',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140128/waga-quote/seed/logos/logo-sarbet-apex-steel.png',
    priceFactor: 1.04,
  },
  {
    slug: 'piassa-heritage-hardware',
    name: 'Piassa Heritage Hardware',
    nameAm: 'ፒያሳ ሄሪቴጅ ሃርድዌር',
    description:
      'Central Addis construction supply shop specializing in finishing paint, nails, binding wire, roofing sheets, and cement.',
    location: 'Piassa, Addis Ababa',
    address: 'Churchill Avenue, Piassa, Addis Ababa',
    latitude: 9.0358,
    longitude: 38.7524,
    deliveryFee: null,
    deliveryNote: 'Pickup preferred; delivery quoted per distance.',
    planTier: 'STARTER',
    loginUsername: 'piassahard-1009',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140129/waga-quote/seed/logos/logo-piassa-heritage-hardware.png',
    priceFactor: 1.02,
  },
  {
    slug: 'gotera-express-supply',
    name: 'Gotera Express Material Yard',
    nameAm: 'ጎተራ ኤክስፕረስ የግንባታ እቃዎች',
    description:
      'Express loading yard at Gotera Interchange offering bulk Dangote/Derba cement, rebar, sand, and gravel 02.',
    location: 'Gotera, Addis Ababa',
    address: 'Gotera Interchange, Kirkos Sub-City, Addis Ababa',
    latitude: 8.9838,
    longitude: 38.7611,
    deliveryFee: 1000,
    deliveryNote: '1,000 ETB delivery inside Kirkos & Bole borders.',
    planTier: 'STARTER',
    loginUsername: 'goteraexp-1010',
    logoUrl: 'https://res.cloudinary.com/vmhpsvzq/image/upload/v1798140130/waga-quote/seed/logos/logo-gotera-express-supply.png',
    priceFactor: 0.99,
  },
];

interface BaseProductDef {
  key: string;
  sku: string;
  nameEn: string;
  nameAm: string;
  aliases: string[];
  unit: string;
  unitAm: string;
  basePrice: number;
  baseStock: number;
  images: string[];
}

const BASE_CATALOG: BaseProductDef[] = [
  {
    key: 'dangote-50kg',
    sku: 'CEM-DAN-50',
    nameEn: 'Dangote OPC Cement',
    nameAm: 'ዳንጎቴ ሲሚንቶ',
    aliases: ['dangote', 'dangot', 'cement', 'siminto', 'sminto', 'opc', 'jonya', 'ዳንጎቴ', 'ሲሚንቶ', 'ስሚንቶ', 'ጆንያ'],
    unit: '50 kg bag',
    unitAm: '50 ኪ.ግ ጆንያ',
    basePrice: 1320,
    baseStock: 420,
    images: IMG.cement,
  },
  {
    key: 'derba-50kg',
    sku: 'CEM-DER-50',
    nameEn: 'Derba PPC Cement',
    nameAm: 'ደርባ ሲሚንቶ',
    aliases: ['derba', 'drba', 'cement', 'siminto', 'ppc', 'jonya', 'ደርባ', 'ሲሚንቶ', 'ስሚንቶ', 'ጆንያ'],
    unit: '50 kg bag',
    unitAm: '50 ኪ.ግ ጆንያ',
    basePrice: 1260,
    baseStock: 350,
    images: IMG.cement,
  },
  {
    key: 'cement-quintal',
    sku: 'CEM-BULK-100',
    nameEn: 'OPC Cement (Bulk Quintal)',
    nameAm: 'ሲሚንቶ (በኩንታል)',
    aliases: ['quintal', 'kuntal', 'kuntl', 'cement quintal', 'ኩንታል', 'ሲሚንቶ ኩንታል'],
    unit: 'quintal (100 kg)',
    unitAm: 'ኩንታል (100 ኪ.ግ)',
    basePrice: 2580,
    baseStock: 140,
    images: IMG.cement,
  },
  {
    key: 'rebar-16mm',
    sku: 'REB-16MM',
    nameEn: 'Rebar 16mm (Deformed Steel)',
    nameAm: 'የብረት 16 ሚሜ',
    aliases: ['rebar 16', 'rebr 16', '16mm', 'ferro 16', 'biret 16', 'ብረት 16', 'ባለ 16 ብረት'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    basePrice: 3600,
    baseStock: 95,
    images: IMG.rebar,
  },
  {
    key: 'rebar-12mm',
    sku: 'REB-12MM',
    nameEn: 'Rebar 12mm (Deformed Steel)',
    nameAm: 'የብረት 12 ሚሜ',
    aliases: ['rebar 12', 'rebr 12', '12mm', 'iron bar 12', 'ferro 12', 'biret 12', 'ብረት 12', 'ባለ 12 ብረት'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    basePrice: 2040,
    baseStock: 260,
    images: IMG.rebar,
  },
  {
    key: 'rebar-10mm',
    sku: 'REB-10MM',
    nameEn: 'Rebar 10mm (Deformed Steel)',
    nameAm: 'የብረት 10 ሚሜ',
    aliases: ['rebar 10', 'rebr 10', '10mm', 'ferro 10', 'biret 10', 'ብረት 10', 'ባለ 10 ብረት'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    basePrice: 1410,
    baseStock: 310,
    images: IMG.rebar,
  },
  {
    key: 'rebar-8mm',
    sku: 'REB-8MM',
    nameEn: 'Rebar 8mm (Deformed Steel)',
    nameAm: 'የብረት 8 ሚሜ',
    aliases: ['rebar 8', 'rebr 8', '8mm', 'ferro 8', 'biret 8', 'ብረት 8', 'ባለ 8 ብረት'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    basePrice: 910,
    baseStock: 400,
    images: IMG.rebar,
  },
  {
    key: 'hcb-20cm',
    sku: 'HCB-20',
    nameEn: 'Hollow Concrete Block 20cm (HCB)',
    nameAm: 'ብሎኬት 20 ሴ.ሜ',
    aliases: ['block 20', 'blkt 20', 'hcb 20', 'bloket 20', 'ብሎኬት 20', 'ባለ 20 ብሎኬት'],
    unit: 'piece',
    unitAm: 'ፍሬ',
    basePrice: 48,
    baseStock: 2500,
    images: IMG.blocks,
  },
  {
    key: 'hcb-15cm',
    sku: 'HCB-15',
    nameEn: 'Hollow Concrete Block 15cm (HCB)',
    nameAm: 'ብሎኬት 15 ሴ.ሜ',
    aliases: ['block 15', 'blkt 15', 'hcb 15', 'bloket 15', 'ብሎኬት 15', 'ባለ 15 ብሎኬት'],
    unit: 'piece',
    unitAm: 'ፍሬ',
    basePrice: 38,
    baseStock: 3200,
    images: IMG.blocks,
  },
  {
    key: 'river-sand',
    sku: 'AGG-SAND',
    nameEn: 'Washed River Sand',
    nameAm: 'አሸዋ',
    aliases: ['sand', 'river sand', 'ashewa', 'ashw', 'አሸዋ', 'አሽዋ'],
    unit: 'm³',
    unitAm: 'ሜትር ኩብ',
    basePrice: 2650,
    baseStock: 80,
    images: IMG.aggregates,
  },
  {
    key: 'gravel-02',
    sku: 'AGG-GRV-02',
    nameEn: 'Crushed Aggregate (Gravel 02)',
    nameAm: 'ጠጠር (02)',
    aliases: ['gravel', 'aggregate', 'teter', 'ttr', '02', 'ጠጠር', 'ጠጠር 02'],
    unit: 'm³',
    unitAm: 'ሜትር ኩብ',
    basePrice: 2450,
    baseStock: 75,
    images: IMG.aggregates,
  },
  {
    key: 'korkoro-28g',
    sku: 'ROOF-28G',
    nameEn: 'Corrugated Iron Sheet 28G (2m)',
    nameAm: 'ባለ 28 ጌጅ ቆርቆሮ',
    aliases: ['korkoro', 'iron sheet', 'roofing', 'ቆርቆሮ', '28g'],
    unit: 'sheet',
    unitAm: 'ፍሬ',
    basePrice: 890,
    baseStock: 180,
    images: IMG.roofing,
  },
  {
    key: 'binding-wire',
    sku: 'HRD-WIRE',
    nameEn: 'Binding Wire',
    nameAm: 'ማሰሪያ ሽቦ',
    aliases: ['binding wire', 'tie wire', 'shibo', 'ሽቦ', 'ማሰሪያ ሽቦ'],
    unit: 'kg',
    unitAm: 'ኪ.ግ',
    basePrice: 230,
    baseStock: 210,
    images: IMG.hardware,
  },
  {
    key: 'nails-3in',
    sku: 'HRD-NAIL-3',
    nameEn: 'Wire Nails (3 inch)',
    nameAm: 'ምስማር (ባለ 3 ኢንች)',
    aliases: ['nails', 'mismar', 'mismar 3', 'ምስማር', 'ሚስማር'],
    unit: 'kg',
    unitAm: 'ኪ.ግ',
    basePrice: 250,
    baseStock: 190,
    images: IMG.hardware,
  },
  {
    key: 'plastic-paint-20l',
    sku: 'PNT-PLS-20L',
    nameEn: 'Interior Plastic Paint (20L)',
    nameAm: 'ፕላስቲክ ቀለም (20 ሊትር)',
    aliases: ['paint', 'plastic paint', 'kelem', 'ቀለም', 'ፕላስቲክ ቀለም'],
    unit: 'gallon (20L)',
    unitAm: 'ጋሎን (20 ሊትር)',
    basePrice: 3800,
    baseStock: 45,
    images: IMG.paint,
  },
];

async function main() {
  const plansByTier = new Map<string, string>();
  for (const plan of SEED_PLANS) {
    const saved = await prisma.subscriptionPlan.upsert({
      where: { tier: plan.tier },
      update: {
        name: plan.name,
        tagline: plan.tagline,
        priceMonthly: plan.priceMonthly,
        maxProducts: plan.maxProducts,
        maxQuotesMo: plan.maxQuotesMo,
        searchRankPct: plan.searchRankPct,
        isPopular: plan.isPopular,
        features: plan.features,
      },
      create: plan,
    });
    plansByTier.set(plan.tier, saved.id);
  }
  console.log(`Seeded ${SEED_PLANS.length} subscription plans.`);

  const isProd = process.env.NODE_ENV === 'production';
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? 'admin@wagaquote.local')
    .trim()
    .toLowerCase();
  const adminPassword =
    process.env.SEED_ADMIN_PASSWORD ?? (isProd ? undefined : 'ChangeMeAdmin123!');
  if (adminPassword) {
    const adminHash = await hashPassword(adminPassword);
    await prisma.user.upsert({
      where: { email: adminEmail },
      update: { role: 'ADMIN', isActive: true, isEmailVerified: true },
      create: {
        email: adminEmail,
        name: 'Platform Admin',
        passwordHash: adminHash,
        role: 'ADMIN',
        isActive: true,
        isEmailVerified: true,
      },
    });
  }

  const ownerEmail = (process.env.SEED_OWNER_EMAIL ?? 'owner@addisbuild.local')
    .trim()
    .toLowerCase();
  const ownerPassword =
    process.env.SEED_OWNER_PASSWORD ?? (isProd ? undefined : 'ChangeMeOwner123!');
  const defaultOwnerHash = await hashPassword(ownerPassword ?? 'ChangeMeOwner123!');
  const shopLoginHash = await hashPassword('ShopPass123!');

  let primaryOwnerId: string | null = null;
  let primaryShopId: string | null = null;
  let totalProducts = 0;

  const now = new Date();
  const nextMonth = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);

  for (let sIdx = 0; sIdx < SEED_SHOPS.length; sIdx++) {
    const s = SEED_SHOPS[sIdx];
    const shop = await prisma.shop.upsert({
      where: { slug: s.slug },
      update: {
        name: s.name,
        nameAm: s.nameAm,
        description: s.description,
        location: s.location,
        address: s.address,
        latitude: s.latitude,
        longitude: s.longitude,
        logoUrl: s.logoUrl,
        photoUrls: IMG.yard,
        deliveryFee: s.deliveryFee,
        deliveryNote: s.deliveryNote,
        loginUsername: s.loginUsername,
        loginPasswordHash: shopLoginHash,
        mustChangeShopPassword: false,
      },
      create: {
        slug: s.slug,
        name: s.name,
        nameAm: s.nameAm,
        description: s.description,
        location: s.location,
        address: s.address,
        latitude: s.latitude,
        longitude: s.longitude,
        logoUrl: s.logoUrl,
        photoUrls: IMG.yard,
        deliveryFee: s.deliveryFee,
        deliveryNote: s.deliveryNote,
        loginUsername: s.loginUsername,
        loginPasswordHash: shopLoginHash,
        mustChangeShopPassword: false,
      },
    });

    if (sIdx === 0) primaryShopId = shop.id;

    // Link dedicated owner email for the first shop; generate owner account for others
    const emailForShop = sIdx === 0 ? ownerEmail : `owner.${s.slug}@wagaquote.local`;
    const ownerUser = await prisma.user.upsert({
      where: { email: emailForShop },
      update: { role: 'SHOP_OWNER', shopId: shop.id, isActive: true, isEmailVerified: true },
      create: {
        email: emailForShop,
        name: `${s.name} Owner`,
        passwordHash: defaultOwnerHash,
        role: 'SHOP_OWNER',
        shopId: shop.id,
        isActive: true,
        isEmailVerified: true,
      },
    });
    if (sIdx === 0) primaryOwnerId = ownerUser.id;

    await prisma.shop.update({
      where: { id: shop.id },
      data: { ownerId: ownerUser.id },
    });

    const planId = plansByTier.get(s.planTier);
    if (planId) {
      await prisma.shopSubscription.upsert({
        where: { shopId: shop.id },
        update: { planId, status: 'ACTIVE', startsAt: now, endsAt: nextMonth },
        create: {
          shopId: shop.id,
          planId,
          status: 'ACTIVE',
          startsAt: now,
          endsAt: nextMonth,
          paymentRef: `DEMO-SEED-${s.planTier}-${sIdx + 1}`,
        },
      });
    }

    for (let pIdx = 0; pIdx < BASE_CATALOG.length; pIdx++) {
      const bp = BASE_CATALOG[pIdx];
      const jitter = 1 + (((sIdx * 7 + pIdx * 3) % 9) - 4) * 0.01;
      const computedPrice = Math.round(bp.basePrice * s.priceFactor * jitter);
      // Mark a tiny realistic subset out of stock so AI can report availability accurately
      const inStock = !(sIdx % 4 === 2 && pIdx === 3);
      const stockQty = inStock
        ? Math.max(10, Math.round(bp.baseStock * (0.6 + ((sIdx + pIdx) % 5) * 0.2)))
        : 0;
      const productId = `prod-${s.slug}-${bp.key}`;

      await prisma.product.upsert({
        where: { id: productId },
        update: {
          shopId: shop.id,
          sku: `${bp.sku}-${sIdx + 1}`,
          nameEn: bp.nameEn,
          nameAm: bp.nameAm,
          aliases: bp.aliases,
          unit: bp.unit,
          unitAm: bp.unitAm,
          price: computedPrice,
          stockQty,
          inStock,
          photoUrl: bp.images[0],
          photoUrls: bp.images,
          priceUpdatedAt: DEMO_PRICE_UPDATED_AT,
        },
        create: {
          id: productId,
          shopId: shop.id,
          sku: `${bp.sku}-${sIdx + 1}`,
          nameEn: bp.nameEn,
          nameAm: bp.nameAm,
          aliases: bp.aliases,
          unit: bp.unit,
          unitAm: bp.unitAm,
          price: computedPrice,
          stockQty,
          inStock,
          photoUrl: bp.images[0],
          photoUrls: bp.images,
          priceUpdatedAt: DEMO_PRICE_UPDATED_AT,
        },
      });
      totalProducts++;
    }
  }

  const buyerEmail = (process.env.SEED_BUYER_EMAIL ?? 'buyer@wagaquote.local')
    .trim()
    .toLowerCase();
  const buyerPassword =
    process.env.SEED_BUYER_PASSWORD ?? (isProd ? undefined : 'ChangeMeBuyer123!');
  if (buyerPassword) {
    const buyerHash = await hashPassword(buyerPassword);
    await prisma.user.upsert({
      where: { email: buyerEmail },
      update: { role: 'USER', shopId: null, isActive: true, isEmailVerified: true },
      create: {
        email: buyerEmail,
        name: 'Demo Buyer',
        passwordHash: buyerHash,
        role: 'USER',
        shopId: null,
        isActive: true,
        isEmailVerified: true,
      },
    });
  }

  console.log(
    `Seeded ${SEED_SHOPS.length} full Addis Ababa shops with ${totalProducts} products (all with logos, yard photos, product images, coordinates, stock & plans).`,
  );
  if (primaryOwnerId && primaryShopId) {
    console.log(
      `Primary owner: ${ownerEmail} | Primary shop login: addisbuild-1001 / ShopPass123!`,
    );
  }
}

main()
  .catch((error: unknown) => {
    console.error('Seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

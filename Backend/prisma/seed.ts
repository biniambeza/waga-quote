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

const DEMO_SHOP_SLUG = 'addis-build-supply';

// Sample demo prices for hackathon development only.
// Replace with verified public prices (or permissioned shop price list) before final submission.
const DEMO_PRICE_UPDATED_AT = new Date('2026-12-24T00:00:00.000Z');

interface SeedProduct {
  id: string;
  nameEn: string;
  nameAm: string;
  aliases: string[];
  unit: string;
  unitAm: string;
  price: number;
}

const SEED_PRODUCTS: SeedProduct[] = [
  {
    id: 'prod-addis-cement-dangote-50kg',
    nameEn: 'Dangote OPC Cement',
    nameAm: 'ዳንጎቴ ሲሚንቶ',
    aliases: ['dangote', 'cement', 'siminto', 'opc', 'ዳንጎቴ', 'ሲሚንቶ', 'ስሚንቶ'],
    unit: '50 kg bag',
    unitAm: '50 ኪ.ግ ከረጢት',
    price: 950,
  },
  {
    id: 'prod-addis-cement-derba-50kg',
    nameEn: 'Derba Cement',
    nameAm: 'ደርባ ሲሚንቶ',
    aliases: ['derba', 'cement', 'siminto', 'ppc', 'ደርባ', 'ሲሚንቶ', 'ስሚንቶ'],
    unit: '50 kg bag',
    unitAm: '50 ኪ.ግ ከረጢት',
    price: 920,
  },
  {
    id: 'prod-addis-cement-bulk-quintal',
    nameEn: 'OPC Cement (Bulk Quintal)',
    nameAm: 'ሲሚንቶ (በኩንታል)',
    aliases: ['quintal', 'kuntal', 'cement quintal', 'ኩንታል', 'ሲሚንቶ ኩንታል'],
    unit: 'quintal (100 kg)',
    unitAm: 'ኩንታል (100 ኪ.ግ)',
    price: 1850,
  },
  {
    id: 'prod-addis-rebar-12mm',
    nameEn: 'Rebar 12mm (Deformed Steel)',
    nameAm: 'የብረት 12 ሚሜ',
    aliases: ['rebar 12', '12mm', '12 mm', 'iron bar 12', 'ferro 12', 'biret 12', 'ብረት 12', 'ባለ 12 ብረት'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    price: 1250,
  },
  {
    id: 'prod-addis-rebar-10mm',
    nameEn: 'Rebar 10mm (Deformed Steel)',
    nameAm: 'የብረት 10 ሚሜ',
    aliases: ['rebar 10', '10mm', '10 mm', 'iron bar 10', 'ferro 10', 'biret 10', 'ብረት 10', 'ባለ 10 ብረት'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    price: 890,
  },
  {
    id: 'prod-addis-rebar-8mm',
    nameEn: 'Rebar 8mm (Deformed Steel)',
    nameAm: 'የብረት 8 ሚሜ',
    aliases: ['rebar 8', '8mm', '8 mm', 'iron bar 8', 'ferro 8', 'biret 8', 'ብረት 8', 'ባለ 8 ብረት'],
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    price: 580,
  },
  {
    id: 'prod-addis-hcb-20cm',
    nameEn: 'Hollow Concrete Block 20cm (HCB)',
    nameAm: 'ብሎኬት 20 ሴ.ሜ',
    aliases: ['block 20', 'hcb 20', '20cm block', 'bloket 20', 'ብሎኬት 20', 'ባለ 20 ብሎኬት'],
    unit: 'piece',
    unitAm: 'ፍሬ',
    price: 48,
  },
  {
    id: 'prod-addis-hcb-15cm',
    nameEn: 'Hollow Concrete Block 15cm (HCB)',
    nameAm: 'ብሎኬት 15 ሴ.ሜ',
    aliases: ['block 15', 'hcb 15', '15cm block', 'bloket 15', 'ብሎኬት 15', 'ባለ 15 ብሎኬት'],
    unit: 'piece',
    unitAm: 'ፍሬ',
    price: 38,
  },
  {
    id: 'prod-addis-sand-river',
    nameEn: 'River Sand',
    nameAm: 'አሸዋ',
    aliases: ['sand', 'river sand', 'ashewa', 'ashawa', 'አሸዋ', 'አሽዋ'],
    unit: 'm³',
    unitAm: 'ሜትር ኩብ',
    price: 2600,
  },
  {
    id: 'prod-addis-aggregate-02',
    nameEn: 'Crushed Aggregate (Gravel 02)',
    nameAm: 'ጠጠር (02)',
    aliases: ['gravel', 'aggregate', 'teter', '02', 'crushed stone', 'ጠጠር', 'ጠጠር 02'],
    unit: 'm³',
    unitAm: 'ሜትር ኩብ',
    price: 2400,
  },
  {
    id: 'prod-addis-binding-wire',
    nameEn: 'Binding Wire',
    nameAm: 'ማሰሪያ ሽቦ',
    aliases: ['binding wire', 'tie wire', 'shibo', 'maseriya shibo', 'ሽቦ', 'ማሰሪያ ሽቦ'],
    unit: 'kg',
    unitAm: 'ኪ.ግ',
    price: 220,
  },
  {
    id: 'prod-addis-nails-3in',
    nameEn: 'Wire Nails (3 inch)',
    nameAm: 'ምስማር (ባለ 3 ኢንች)',
    aliases: ['nails', '3 inch nails', 'mismar', 'mismar 3', 'ምስማር', 'ባለ 3 ምስማር'],
    unit: 'kg',
    unitAm: 'ኪ.ግ',
    price: 180,
  },
];

async function main() {
  const shop = await prisma.shop.upsert({
    where: { slug: DEMO_SHOP_SLUG },
    update: {
      name: 'Addis Build Supply',
      nameAm: 'አዲስ ቢልድ ሰፕላይ',
      location: 'Megenagna, Addis Ababa',
      // Kept null on purpose to enforce the rule: unknown delivery fee is shown as unknown, never 0.
      deliveryFee: null,
      deliveryNote:
        'Delivery fee is confirmed by the shop owner based on distance in Addis Ababa.',
    },
    create: {
      slug: DEMO_SHOP_SLUG,
      name: 'Addis Build Supply',
      nameAm: 'አዲስ ቢልድ ሰፕላይ',
      location: 'Megenagna, Addis Ababa',
      deliveryFee: null,
      deliveryNote:
        'Delivery fee is confirmed by the shop owner based on distance in Addis Ababa.',
    },
  });

  for (const product of SEED_PRODUCTS) {
    await prisma.product.upsert({
      where: { id: product.id },
      update: {
        shopId: shop.id,
        nameEn: product.nameEn,
        nameAm: product.nameAm,
        aliases: product.aliases,
        unit: product.unit,
        unitAm: product.unitAm,
        price: product.price,
        priceUpdatedAt: DEMO_PRICE_UPDATED_AT,
      },
      create: {
        id: product.id,
        shopId: shop.id,
        nameEn: product.nameEn,
        nameAm: product.nameAm,
        aliases: product.aliases,
        unit: product.unit,
        unitAm: product.unitAm,
        price: product.price,
        priceUpdatedAt: DEMO_PRICE_UPDATED_AT,
      },
    });
  }

  console.log(
    `Seeded shop "${shop.name}" (${shop.slug}) with ${SEED_PRODUCTS.length} products.`,
  );

  // Seed demo RBAC users in non-production (or when explicit env passwords are supplied).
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
    console.log(`Seeded ADMIN user: ${adminEmail}`);
  }

  const ownerEmail = (process.env.SEED_OWNER_EMAIL ?? 'owner@addisbuild.local')
    .trim()
    .toLowerCase();
  const ownerPassword =
    process.env.SEED_OWNER_PASSWORD ?? (isProd ? undefined : 'ChangeMeOwner123!');

  if (ownerPassword) {
    const ownerHash = await hashPassword(ownerPassword);
    await prisma.user.upsert({
      where: { email: ownerEmail },
      update: { role: 'SHOP_OWNER', shopId: shop.id, isActive: true, isEmailVerified: true },
      create: {
        email: ownerEmail,
        name: 'Addis Build Owner',
        passwordHash: ownerHash,
        role: 'SHOP_OWNER',
        shopId: shop.id,
        isActive: true,
        isEmailVerified: true,
      },
    });
    console.log(`Seeded SHOP_OWNER user: ${ownerEmail} (shop: ${shop.slug})`);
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
    console.log(`Seeded USER (buyer) account: ${buyerEmail}`);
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

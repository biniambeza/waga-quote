import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client.js";

const SAMPLE_PRODUCTS = [
  {
    id: "prod-cement-dangote-50kg",
    nameEn: "Dangote OPC Cement (50 kg bag)",
    nameAm: "ዳንጎቴ ሲሚንቶ (50 ኪ.ግ ጆንያ)",
    aliases: ["dangote", "cement", "siminto", "ሲሚንቶ", "ዳንጎቴ", "opc", "50kg"],
    unit: "50 kg bag",
    unitAm: "50 ኪ.ግ ጆንያ",
    price: 1350,
    priceUpdatedAt: new Date("2026-12-23"),
  },
  {
    id: "prod-cement-derba-50kg",
    nameEn: "Derba PPC Cement (50 kg bag)",
    nameAm: "ደርባ ሲሚንቶ (50 ኪ.ግ ጆንያ)",
    aliases: ["derba", "ppc", "ደርባ", "ደርባ ሲሚንቶ"],
    unit: "50 kg bag",
    unitAm: "50 ኪ.ግ ጆንያ",
    price: 1280,
    priceUpdatedAt: new Date("2026-12-23"),
  },
  {
    id: "prod-rebar-8mm",
    nameEn: "Deformed Rebar 8mm (12m bar)",
    nameAm: "ባለ 8 ሚ.ሜ ፌሮ ብረት (12 ሜትር)",
    aliases: ["rebar 8mm", "8mm", "ferro 8", "ፌሮ 8", "ብረት 8", "8 ሚሜ"],
    unit: "12m bar",
    unitAm: "12 ሜትር በርጋ",
    price: 920,
    priceUpdatedAt: new Date("2026-12-22"),
  },
  {
    id: "prod-rebar-10mm",
    nameEn: "Deformed Rebar 10mm (12m bar)",
    nameAm: "ባለ 10 ሚ.ሜ ፌሮ ብረት (12 ሜትር)",
    aliases: ["rebar 10mm", "10mm", "ferro 10", "ፌሮ 10", "ብረት 10", "10 ሚሜ"],
    unit: "12m bar",
    unitAm: "12 ሜትር በርጋ",
    price: 1420,
    priceUpdatedAt: new Date("2026-12-22"),
  },
  {
    id: "prod-rebar-12mm",
    nameEn: "Deformed Rebar 12mm (12m bar)",
    nameAm: "ባለ 12 ሚ.ሜ ፌሮ ብረት (12 ሜትር)",
    aliases: ["rebar 12mm", "12mm", "ferro 12", "ፌሮ 12", "ብረት 12", "12 ሚሜ"],
    unit: "12m bar",
    unitAm: "12 ሜትር በርጋ",
    price: 2050,
    priceUpdatedAt: new Date("2026-12-22"),
  },
  {
    id: "prod-rebar-16mm",
    nameEn: "Deformed Rebar 16mm (12m bar)",
    nameAm: "ባለ 16 ሚ.ሜ ፌሮ ብረት (12 ሜትር)",
    aliases: ["rebar 16mm", "16mm", "ferro 16", "ፌሮ 16", "ብረት 16", "16 ሚሜ"],
    unit: "12m bar",
    unitAm: "12 ሜትር በርጋ",
    price: 3650,
    priceUpdatedAt: new Date("2026-12-22"),
  },
  {
    id: "prod-korkoro-28g",
    nameEn: "Corrugated Iron Sheet 28 Gauge (2m)",
    nameAm: "ባለ 28 ጌጅ ቆርቆሮ (2 ሜትር)",
    aliases: ["korkoro", "iron sheet", "corrugated", "ቆርቆሮ", "28 gauge"],
    unit: "sheet",
    unitAm: "ፍሬ",
    price: 890,
    priceUpdatedAt: new Date("2026-12-21"),
  },
  {
    id: "prod-sand-16m3",
    nameEn: "Washed River Sand (16 m³ Sino truck)",
    nameAm: "የታጠበ አሸዋ (16 ሜትር ኩብ ሲኖ)",
    aliases: ["sand", "ashewa", "አሸዋ", "river sand", "16m3"],
    unit: "16 m³ truck",
    unitAm: "16 ሜ.ኩ ሲኖ",
    price: 28000,
    priceUpdatedAt: new Date("2026-12-20"),
  },
  {
    id: "prod-gravel-02",
    nameEn: "Crushed Gravel 02 (16 m³ Sino truck)",
    nameAm: "ጠጠር 02 (16 ሜትር ኩብ ሲኖ)",
    aliases: ["gravel", "teter", "ጠጠር", "02", "aggregate"],
    unit: "16 m³ truck",
    unitAm: "16 ሜ.ኩ ሲኖ",
    price: 24500,
    priceUpdatedAt: new Date("2026-12-20"),
  },
  {
    id: "prod-nails-kg",
    nameEn: "Assorted Wire Nails (1 kg)",
    nameAm: "ሚስማር (1 ኪ.ግ)",
    aliases: ["nail", "nails", "mismar", "ሚስማር"],
    unit: "kg",
    unitAm: "ኪ.ግ",
    price: 260,
    priceUpdatedAt: new Date("2026-12-19"),
  },
];

async function main() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString || connectionString.includes("ep-example")) {
    throw new Error("Please set a real Neon DATABASE_URL in Backend/.env first.");
  }

  const adapter = new PrismaPg({ connectionString });
  const prisma = new PrismaClient({ adapter });

  try {
    const shop = await prisma.shop.upsert({
      where: { slug: "abebe-building-materials" },
      update: {
        name: "Abebe & Sons Construction Materials",
        nameAm: "አበበ እና ልጆች የግንባታ ዕቃዎች መደብር",
        location: "Merkato / Gojjam Berenda, Addis Ababa",
        deliveryFee: null,
        deliveryNote: "Delivery fee depends on truck distance and load; owner will confirm.",
      },
      create: {
        slug: "abebe-building-materials",
        name: "Abebe & Sons Construction Materials",
        nameAm: "አበበ እና ልጆች የግንባታ ዕቃዎች መደብር",
        location: "Merkato / Gojjam Berenda, Addis Ababa",
        deliveryFee: null,
        deliveryNote: "Delivery fee depends on truck distance and load; owner will confirm.",
      },
    });

    await prisma.product.deleteMany({ where: { shopId: shop.id } });

    await prisma.product.createMany({
      data: SAMPLE_PRODUCTS.map((p) => ({
        ...p,
        shopId: shop.id,
      })),
    });

    console.log(`Seeded "${shop.name}" with ${SAMPLE_PRODUCTS.length} products.`);
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

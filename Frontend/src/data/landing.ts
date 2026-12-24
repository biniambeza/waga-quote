export interface ValuePillar {
  title: string;
  subtitle: string;
  icon: 'clock' | 'languages' | 'shield' | 'check';
}

export interface MaterialCategory {
  title: string;
  titleAm: string;
  description: string;
  icon: 'layers' | 'wrench' | 'blocks' | 'ruler';
}

export interface ShowcaseMaterial {
  nameEn: string;
  nameAm: string;
  unit: string;
  unitAm: string;
  priceEtb: string;
  updatedAt: string;
  description: string;
  image: string;
  icon: 'layers' | 'wrench' | 'blocks' | 'truck' | 'ruler' | 'shield';
}

export interface ComparisonRow {
  hand: string;
  waga: string;
}

export interface StatItem {
  value: string;
  label: string;
  icon: 'layers' | 'languages' | 'shield' | 'users';
}

export const NAV_LINKS = [
  { label: 'Home', href: '#home' },
  { label: 'Materials', href: '#materials' },
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'Why Waga', href: '#comparison' },
];

export const VALUE_PILLARS: ValuePillar[] = [
  {
    title: 'Instant Quotes',
    subtitle: 'Replies in seconds',
    icon: 'clock',
  },
  {
    title: 'Amharic & English',
    subtitle: 'Mixed requests supported',
    icon: 'languages',
  },
  {
    title: 'Real Shop Prices',
    subtitle: 'Zero invented figures',
    icon: 'shield',
  },
  {
    title: 'Owner Approved',
    subtitle: 'Transparent order flow',
    icon: 'check',
  },
];

export const MATERIAL_CATEGORIES: MaterialCategory[] = [
  {
    title: 'Cement & Concrete',
    titleAm: 'ሲሚንቶ',
    description: 'OPC & PPC bags and bulk quintals matched strictly by unit.',
    icon: 'layers',
  },
  {
    title: 'Rebar & Steel',
    titleAm: 'ብረት',
    description: 'Deformed 8mm, 10mm, and 12mm steel bars priced per 12 m bar.',
    icon: 'wrench',
  },
  {
    title: 'Blocks & Aggregates',
    titleAm: 'ብሎኬት እና አሸዋ',
    description: 'Hollow concrete blocks (HCB), river sand, and 02 gravel.',
    icon: 'blocks',
  },
  {
    title: 'Wire & Fasteners',
    titleAm: 'ሽቦ እና ምስማር',
    description: 'Binding wire and 3-inch construction nails priced per kg.',
    icon: 'ruler',
  },
];

export const SHOWCASE_MATERIALS: ShowcaseMaterial[] = [
  {
    nameEn: 'Dangote OPC Cement',
    nameAm: 'ዳንጎቴ ሲሚንቶ',
    unit: '50 kg bag',
    unitAm: '50 ኪ.ግ ከረጢት',
    priceEtb: '950 ETB',
    updatedAt: '24 Dec 2026',
    description: 'Strictly separated from bulk quintal pricing so totals stay exact.',
    image: '/images/materials-depot.jpg',
    icon: 'layers',
  },
  {
    nameEn: 'Rebar 12mm Steel',
    nameAm: 'የብረት 12 ሚሜ',
    unit: '12 m bar',
    unitAm: '12 ሜትር ብረት',
    priceEtb: '1,250 ETB',
    updatedAt: '24 Dec 2026',
    description: 'High-strength deformed steel matched cleanly from EN or Amharic names.',
    image: '/images/construction-frame.jpg',
    icon: 'wrench',
  },
  {
    nameEn: 'Hollow Concrete Block',
    nameAm: 'ብሎኬት 20 ሴ.ሜ',
    unit: 'piece',
    unitAm: 'ፍሬ',
    priceEtb: '48 ETB',
    updatedAt: '24 Dec 2026',
    description: '20cm and 15cm blocks quoted individually with quantity clarity checks.',
    image: '/images/materials-depot.jpg',
    icon: 'blocks',
  },
  {
    nameEn: 'River Sand',
    nameAm: 'አሸዋ',
    unit: 'm³',
    unitAm: 'ሜትር ኩብ',
    priceEtb: '2,600 ETB',
    updatedAt: '24 Dec 2026',
    description: 'Clear cubic-meter pricing with delivery fee shown as TBD when unknown.',
    image: '/images/hero-construction.jpg',
    icon: 'truck',
  },
  {
    nameEn: 'Crushed Gravel (02)',
    nameAm: 'ጠጠር (02)',
    unit: 'm³',
    unitAm: 'ሜትር ኩብ',
    priceEtb: '2,400 ETB',
    updatedAt: '24 Dec 2026',
    description: 'Alias-aware matching for short forms like “teter”, “02”, or “ጠጠር”.',
    image: '/images/construction-frame.jpg',
    icon: 'ruler',
  },
  {
    nameEn: 'Binding Wire',
    nameAm: 'ማሰሪያ ሽቦ',
    unit: 'kg',
    unitAm: 'ኪ.ግ',
    priceEtb: '220 ETB',
    updatedAt: '24 Dec 2026',
    description: 'Every line item carries a snapshot of the date its price was updated.',
    image: '/images/materials-depot.jpg',
    icon: 'shield',
  },
];

export const COMPARISON_ROWS: ComparisonRow[] = [
  { hand: 'Staff reads each request manually', waga: 'AI extracts items and quantities' },
  { hand: 'Looks up each price by hand', waga: 'App matches the verified price list' },
  { hand: 'Adds up totals on a calculator', waga: 'Deterministic code calculates totals' },
  { hand: 'Replies only when staff is free', waga: 'Quote appears right away, 24/7' },
];

export const TRUST_STATS: StatItem[] = [
  { value: '12', label: 'Seeded Materials', icon: 'layers' },
  { value: '2', label: 'Languages (EN / አማ)', icon: 'languages' },
  { value: '100%', label: 'Price-List Grounded', icon: 'shield' },
  { value: '0', label: 'Customer Sign-Ups', icon: 'users' },
];

export const BUSINESS_RULES = [
  'Prices come only from the shop’s verified price list.',
  'Units match strictly — a 50 kg bag is never treated as a quintal.',
  'Unknown delivery fees are shown as TBD, never as zero.',
  'No automatic discounts, stock promises, or unapproved orders.',
];

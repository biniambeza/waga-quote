import type { Metadata } from 'next';
import {
  Inter,
  JetBrains_Mono,
  Noto_Sans_Ethiopic,
  Space_Grotesk,
} from 'next/font/google';
import './globals.css';

const inter = Inter({
  variable: '--font-inter',
  subsets: ['latin'],
});

const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
  weight: ['500', '600', '700'],
});

const jetbrainsMono = JetBrains_Mono({
  variable: '--font-jetbrains-mono',
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
});

const notoEthiopic = Noto_Sans_Ethiopic({
  variable: '--font-noto-ethiopic',
  subsets: ['ethiopic'],
  weight: ['400', '500', '600', '700'],
});

export const metadata: Metadata = {
  title: 'WagaQuote — AI Construction Material Supplier Platform',
  description:
    'Register your construction supply shop and let AI handle instant text & voice quotes in Amharic or English from your real price list.',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${notoEthiopic.variable} scroll-smooth antialiased`}
    >
      <body className="min-h-screen overflow-x-hidden bg-stone-50 font-sans text-carbon-900">
        {children}
      </body>
    </html>
  );
}

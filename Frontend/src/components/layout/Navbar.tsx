'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearAuthSession, getStoredUser } from '@/lib/auth';
import type { AuthUser } from '@/lib/types';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { ButtonLink } from '@/components/ui/Button';
import { ArrowRightIcon, CloseIcon, LogOutIcon, MenuIcon } from '@/components/ui/Icons';

const LINKS = [
  { label: 'About', href: '/#about' },
  { label: 'How It Works', href: '/#how-it-works' },
  { label: 'Pricing', href: '/#pricing' },
  { label: 'FAQ', href: '/#faq' },
];

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const isHome = pathname === '/';
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);

  useEffect(() => {
    const sync = () => setUser(getStoredUser());
    sync();
    window.addEventListener('waga-auth-change', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('waga-auth-change', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!isHome) {
      queueMicrotask(() => {
        if (!cancelled) setScrolled(true);
      });
      return () => {
        cancelled = true;
      };
    }
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelled = true;
      window.removeEventListener('scroll', onScroll);
    };
  }, [isHome]);

  function handleLogout() {
    clearAuthSession();
    setMenuOpen(false);
    router.push('/');
  }

  return (
    <header
      className={`z-50 w-full transition-colors duration-200 ${
        isHome
          ? `fixed top-0 left-0 right-0 ${
              scrolled || menuOpen
                ? 'border-b border-white/10 bg-carbon-950/95 backdrop-blur-md'
                : 'border-b border-white/10 bg-transparent'
            }`
          : 'sticky top-0 border-b border-white/10 bg-carbon-950/95 backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex h-17 max-w-6xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo inverted />

        <nav className="hidden items-center gap-7 md:flex" aria-label="Main navigation">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-sm font-medium text-stone-300 transition-colors hover:text-brand-amber"
            >
              {link.label}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          {user ? (
            <>
              <ButtonLink href="/dashboard" variant="amber" size="sm">
                {user.role === 'SHOP_OWNER' || user.role === 'ADMIN'
                  ? 'Shop Dashboard'
                  : 'Register My Shop'}
              </ButtonLink>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-stone-300 transition-colors hover:bg-white/10 hover:text-white"
              >
                <LogOutIcon className="h-3.5 w-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className="text-sm font-semibold text-stone-200 transition-colors hover:text-white"
              >
                Sign In
              </Link>
              <ButtonLink href="/register" variant="amber" size="sm">
                Create Account
                <ArrowRightIcon className="h-3.5 w-3.5" />
              </ButtonLink>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/15 text-white transition-colors hover:bg-white/10 md:hidden"
          aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <CloseIcon className="h-5 w-5" /> : <MenuIcon className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <div className="border-t border-white/10 bg-carbon-900 px-4 pb-5 pt-3 md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile navigation">
            {LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMenuOpen(false)}
                className="rounded-xl px-3 py-2.5 text-sm font-medium text-stone-200 hover:bg-white/10 hover:text-brand-amber"
              >
                {link.label}
              </Link>
            ))}
          </nav>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-white/10 pt-4">
            {user ? (
              <>
                <ButtonLink href="/dashboard" variant="amber" className="w-full">
                  {user.role === 'SHOP_OWNER' || user.role === 'ADMIN'
                    ? 'Shop Dashboard'
                    : 'Register My Shop'}
                </ButtonLink>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-stone-200 hover:bg-white/10"
                >
                  <LogOutIcon className="h-4 w-4" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <ButtonLink href="/login" variant="light" className="w-full">
                  Sign In
                </ButtonLink>
                <ButtonLink href="/register" variant="amber" className="w-full">
                  Create Account
                  <ArrowRightIcon className="h-4 w-4" />
                </ButtonLink>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}

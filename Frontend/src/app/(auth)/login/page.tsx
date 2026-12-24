import type { Metadata } from 'next';
import { LoginForm } from '@/components/auth/LoginForm';

export const metadata: Metadata = {
  title: 'Owner Sign In — Waga Quote',
  description: 'Sign in to manage orders, exceptions, and prices for your shop.',
};

export default function LoginPage() {
  return <LoginForm />;
}

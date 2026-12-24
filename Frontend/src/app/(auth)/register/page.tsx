import type { Metadata } from 'next';
import { RegisterForm } from '@/components/auth/RegisterForm';

export const metadata: Metadata = {
  title: 'Register Your Shop — Waga Quote',
  description: 'Create a Waga Quote profile for your construction material shop.',
};

export default function RegisterPage() {
  return <RegisterForm />;
}

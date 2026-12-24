const rawApiUrl = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

/**
 * Base URL for the Waga Quote NestJS backend API (without trailing slash).
 */
export const API_BASE_URL = rawApiUrl.replace(/\/+$/, '');

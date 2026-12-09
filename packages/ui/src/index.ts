import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

export const DESIGN_TOKENS = {
  primary: '#0369A1',
  secondary: '#0891B2',
  accent: '#0D9488',
  background: '#F8FAFC',
  surface: '#FFFFFF',
  text: '#0F172A',
  success: '#15803D',
  warning: '#B45309',
  danger: '#B91C1C',
} as const;

import type { PaginationMeta } from '@smartwater/types';

const BANGKOK_OFFSET_MS = 7 * 60 * 60 * 1000;

const THAI_MONTHS_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;

const EN_MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

function toBangkokParts(input: Date | string): {
  year: number;
  monthIndex: number;
  day: number;
  hours: string;
  minutes: string;
  seconds: string;
} {
  const date = typeof input === 'string' ? new Date(input) : new Date(input.getTime());
  if (Number.isNaN(date.getTime())) {
    throw new Error('Invalid date input');
  }
  const bkk = new Date(date.getTime() + BANGKOK_OFFSET_MS);
  return {
    year: bkk.getUTCFullYear(),
    monthIndex: bkk.getUTCMonth(),
    day: bkk.getUTCDate(),
    hours: String(bkk.getUTCHours()).padStart(2, '0'),
    minutes: String(bkk.getUTCMinutes()).padStart(2, '0'),
    seconds: String(bkk.getUTCSeconds()).padStart(2, '0'),
  };
}

/**
 * Formats a UTC Date or ISO timestamp into Asia/Bangkok date.
 * Thai locale uses Buddhist Era (พ.ศ. = ค.ศ. + 543) without mutating stored UTC values.
 */
export function formatThaiDate(input: Date | string, locale: 'th' | 'en' = 'th'): string {
  const parts = toBangkokParts(input);
  if (locale === 'en') {
    const month = EN_MONTHS_SHORT[parts.monthIndex] ?? 'Jan';
    return `${String(parts.day).padStart(2, '0')} ${month} ${parts.year}`;
  }
  const month = THAI_MONTHS_SHORT[parts.monthIndex] ?? 'ม.ค.';
  const beYear = parts.year + 543;
  return `${parts.day} ${month} ${beYear}`;
}

/**
 * Formats a UTC Date or ISO timestamp into Asia/Bangkok date and HH:mm time.
 */
export function formatThaiDateTime(input: Date | string, locale: 'th' | 'en' = 'th'): string {
  const parts = toBangkokParts(input);
  const datePart = formatThaiDate(input, locale);
  return `${datePart} ${parts.hours}:${parts.minutes}`;
}

/**
 * Formats a monetary value (string or number from Decimal) in Thai Baht.
 */
export function formatTHB(amount: string | number, decimals = 2): string {
  const numeric = typeof amount === 'string' ? Number(amount) : amount;
  if (!Number.isFinite(numeric)) {
    return '฿0.00';
  }
  return new Intl.NumberFormat('th-TH', {
    style: 'currency',
    currency: 'THB',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(numeric);
}

/**
 * Computes standardized pagination metadata.
 */
export function buildPaginationMeta(total: number, page: number, limit: number): PaginationMeta {
  const safeLimit = Math.max(1, limit);
  const safePage = Math.max(1, page);
  const totalPages = Math.max(1, Math.ceil(total / safeLimit));
  return {
    total,
    page: safePage,
    limit: safeLimit,
    totalPages,
  };
}

/**
 * Escapes CSV cells against RFC-4180 delimiters and spreadsheet formula injection (=, +, -, @, tab, CR).
 */
export function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) {
    return '';
  }
  let text = String(value);
  if (/^[=+\-@\t\r]/.test(text)) {
    text = `'${text}`;
  }
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

/**
 * Builds a UTF-8 BOM CSV string suitable for Excel Thai character rendering.
 */
export function buildCsvContent(headers: string[], rows: unknown[][]): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const dataLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return `\uFEFF${[headerLine, ...dataLines].join('\r\n')}`;
}

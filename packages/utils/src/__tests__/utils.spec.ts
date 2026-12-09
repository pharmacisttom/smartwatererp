import { describe, expect, it } from 'vitest';
import {
  buildCsvContent,
  buildPaginationMeta,
  escapeCsvCell,
  formatTHB,
  formatThaiDate,
  formatThaiDateTime,
} from '../index';

describe('@smartwater/utils', () => {
  it('converts UTC timestamp to Asia/Bangkok Thai Buddhist Era without mutating UTC', () => {
    // 2026-12-09T18:30:00Z -> 2026-12-10 01:30 Asia/Bangkok -> 10 ธ.ค. 2569 01:30
    const utcDate = new Date('2026-12-09T18:30:00.000Z');
    const originalTime = utcDate.toISOString();

    expect(formatThaiDate(utcDate, 'th')).toBe('10 ธ.ค. 2569');
    expect(formatThaiDateTime(utcDate, 'th')).toBe('10 ธ.ค. 2569 01:30');
    expect(formatThaiDate(utcDate, 'en')).toBe('10 Dec 2026');
    expect(utcDate.toISOString()).toBe(originalTime);
  });

  it('formats THB decimal strings accurately', () => {
    expect(formatTHB('1250.50')).toContain('1,250.50');
    expect(formatTHB(0)).toContain('0.00');
  });

  it('computes pagination meta cleanly', () => {
    expect(buildPaginationMeta(25, 2, 10)).toEqual({
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
    expect(buildPaginationMeta(0, 1, 10)).toEqual({
      total: 0,
      page: 1,
      limit: 10,
      totalPages: 1,
    });
  });

  it('prevents CSV formula injection and preserves Thai text with UTF-8 BOM', () => {
    expect(escapeCsvCell('=CMD("calc")')).toBe('"\'=CMD(""calc"")"');
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('น้ำดื่ม [DEMO], 600 มล.')).toBe('"น้ำดื่ม [DEMO], 600 มล."');

    const csv = buildCsvContent(['รหัส', 'ชื่อ'], [['SW-001', 'น้ำดื่ม']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('SW-001,น้ำดื่ม');
  });
});

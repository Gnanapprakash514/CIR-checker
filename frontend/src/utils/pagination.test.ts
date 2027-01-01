import { describe, expect, it } from 'vitest';

import {
  clampPage,
  getPageItems,
  getPageRange,
  getTotalPages,
} from './pagination';

describe('pagination helpers', () => {
  it('computes total pages cleanly with a minimum of 1', () => {
    expect(getTotalPages(0, 25)).toBe(1);
    expect(getTotalPages(1, 25)).toBe(1);
    expect(getTotalPages(25, 25)).toBe(1);
    expect(getTotalPages(26, 25)).toBe(2);
    expect(getTotalPages(100, 50)).toBe(2);
    expect(getTotalPages(101, 50)).toBe(3);
  });

  it('clamps out-of-range page numbers safely', () => {
    expect(clampPage(0, 5)).toBe(1);
    expect(clampPage(-3, 5)).toBe(1);
    expect(clampPage(3, 5)).toBe(3);
    expect(clampPage(99, 5)).toBe(5);
    expect(clampPage(Number.NaN, 5)).toBe(1);
    expect(clampPage(2.9, 5)).toBe(2);
  });

  it('computes visible item range for empty, middle, and final pages', () => {
    expect(getPageRange(0, 1, 25)).toEqual({ start: 0, end: 0 });
    expect(getPageRange(120, 1, 50)).toEqual({ start: 1, end: 50 });
    expect(getPageRange(120, 2, 50)).toEqual({ start: 51, end: 100 });
    expect(getPageRange(120, 3, 50)).toEqual({ start: 101, end: 120 });
    expect(getPageRange(120, 10, 50)).toEqual({ start: 101, end: 120 });
  });

  it('returns all page numbers when total pages fit without ellipses', () => {
    expect(getPageItems(1, 1)).toEqual([1]);
    expect(getPageItems(3, 7)).toEqual([1, 2, 3, 4, 5, 6, 7]);
  });

  it('inserts trailing ellipsis near the start of a long range', () => {
    expect(getPageItems(1, 20, 1)).toEqual([1, 2, 'ellipsis', 20]);
    expect(getPageItems(2, 20, 1)).toEqual([1, 2, 3, 'ellipsis', 20]);
    expect(getPageItems(3, 20, 1)).toEqual([1, 2, 3, 4, 'ellipsis', 20]);
  });

  it('inserts both ellipses in the middle of a long range', () => {
    expect(getPageItems(10, 20, 1)).toEqual([1, 'ellipsis', 9, 10, 11, 'ellipsis', 20]);
  });

  it('inserts leading ellipsis near the end of a long range', () => {
    expect(getPageItems(18, 20, 1)).toEqual([1, 'ellipsis', 17, 18, 19, 20]);
    expect(getPageItems(20, 20, 1)).toEqual([1, 'ellipsis', 19, 20]);
  });
});

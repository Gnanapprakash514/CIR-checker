export type PageItem = number | 'ellipsis';

export function getTotalPages(totalItems: number, pageSize: number): number {
  if (totalItems <= 0 || pageSize <= 0) {
    return 1;
  }
  return Math.max(1, Math.ceil(totalItems / pageSize));
}

export function clampPage(page: number, totalPages: number): number {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  if (!Number.isFinite(page)) {
    return 1;
  }
  return Math.min(Math.max(1, Math.floor(page)), safeTotal);
}

export function getPageRange(
  totalItems: number,
  page: number,
  pageSize: number,
): { start: number; end: number } {
  if (totalItems <= 0 || pageSize <= 0) {
    return { start: 0, end: 0 };
  }
  const safeTotalPages = getTotalPages(totalItems, pageSize);
  const safePage = clampPage(page, safeTotalPages);
  const start = (safePage - 1) * pageSize + 1;
  const end = Math.min(safePage * pageSize, totalItems);
  return { start, end };
}

/**
 * Generate numbered page buttons with ellipses for desktop pagination.
 * Always includes page 1 and the last page.
 */
export function getPageItems(
  currentPage: number,
  totalPages: number,
  siblingCount = 1,
): PageItem[] {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const safeCurrent = clampPage(currentPage, safeTotal);
  const safeSiblings = Math.max(0, Math.floor(siblingCount));

  // If total pages fit cleanly without ellipses, show all pages
  const maxDirectPages = safeSiblings * 2 + 5;
  if (safeTotal <= maxDirectPages) {
    return Array.from({ length: safeTotal }, (_, i) => i + 1);
  }

  const leftSibling = Math.max(safeCurrent - safeSiblings, 2);
  const rightSibling = Math.min(safeCurrent + safeSiblings, safeTotal - 1);

  const showLeftEllipsis = leftSibling > 2;
  const showRightEllipsis = rightSibling < safeTotal - 1;

  const items: PageItem[] = [1];

  if (showLeftEllipsis) {
    items.push('ellipsis');
  } else {
    for (let p = 2; p < leftSibling; p += 1) {
      items.push(p);
    }
  }

  for (let p = leftSibling; p <= rightSibling; p += 1) {
    items.push(p);
  }

  if (showRightEllipsis) {
    items.push('ellipsis');
  } else {
    for (let p = rightSibling + 1; p < safeTotal; p += 1) {
      items.push(p);
    }
  }

  items.push(safeTotal);
  return items;
}

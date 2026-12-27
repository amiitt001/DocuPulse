import type { DocItem, PageCardItem } from './types.ts';

export function createPages(count: number): PageCardItem[] {
  return Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    pageNum: index + 1,
    title: `Page ${index + 1}`,
    type: 'text',
    rotation: 0,
    isSelected: false,
    footerLabel: `Pg ${index + 1}`,
  }));
}

export function scanDraft(count: number): DocItem {
  return {
    id: 'draft',
    filename: 'New scan.pdf',
    type: 'pdf',
    pages: count,
    size: 'Preview',
    date: 'Just now',
  };
}

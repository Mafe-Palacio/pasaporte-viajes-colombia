import type React from 'react';

export const FIXED_EXPENSE_CATEGORIES = ['Comida', 'Transporte', 'Hospedaje'] as const;

export type FixedExpenseCategory = (typeof FIXED_EXPENSE_CATEGORIES)[number];

export function isTransportCategory(raw?: string): boolean {
  const lower = (raw ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
  return lower === 'transporte' || lower === 'peajes' || lower === 'transporte/peajes';
}

export function normalizeCategory(raw?: string): string {
  const cleaned = (raw ?? '').trim().replace(/\s+/g, ' ').slice(0, 50);
  if (!cleaned) return 'Otros';

  const lower = cleaned.toLowerCase();
  if (lower === 'comida') return 'Comida';
  if (lower === 'peajes' || lower === 'transporte/peajes' || lower === 'transporte') {
    return 'Transporte';
  }
  if (lower === 'hospedaje') return 'Hospedaje';
  if (lower === 'otros') return 'Otros';

  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

export function isFixedCategory(raw?: string): boolean {
  const norm = normalizeCategory(raw);
  return (FIXED_EXPENSE_CATEGORIES as readonly string[]).includes(norm);
}

const ACCENT_DERIVED_TONES = [
  '#FDA4AF',
  '#7DD3FC',
  '#C4B5FD',
  '#6EE7B7',
  '#FCD34D',
  '#CBD5E1'
];

function hashCategoryName(name: string): number {
  let hash = 5381;
  const normalized = name.trim().toLowerCase();
  for (let i = 0; i < normalized.length; i += 1) {
    hash = (hash * 33) ^ normalized.charCodeAt(i);
  }
  return Math.abs(hash);
}

export interface CategoryVisual {
  badgeClassName: string;
  badgeStyle?: React.CSSProperties;
  chartColor: string;
}

export function getCategoryVisual(rawCategory?: string): CategoryVisual {
  const category = normalizeCategory(rawCategory);

  if (category === 'Comida') {
    return {
      badgeClassName:
        'bg-orange-500/12 text-orange-700 dark:text-orange-300 border border-orange-500/25',
      chartColor: '#FDBA74'
    };
  }
  if (category === 'Transporte') {
    return {
      badgeClassName:
        'bg-sky-500/12 text-sky-700 dark:text-sky-300 border border-sky-500/25',
      chartColor: '#93C5FD'
    };
  }
  if (category === 'Hospedaje') {
    return {
      badgeClassName:
        'bg-violet-500/12 text-violet-700 dark:text-violet-300 border border-violet-500/25',
      chartColor: '#D8B4FE'
    };
  }

  const toneIndex = hashCategoryName(category) % ACCENT_DERIVED_TONES.length;
  const toneColor = ACCENT_DERIVED_TONES[toneIndex];

  return {
    badgeClassName: 'custom-category-badge',
    badgeStyle: { '--cat-tone': toneColor } as React.CSSProperties,
    chartColor: toneColor
  };
}

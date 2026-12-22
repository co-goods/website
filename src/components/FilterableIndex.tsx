'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { IndexItem } from '@/lib/content/index-data';

type Filter = 'featured' | 'all' | 'cited';

const FILTERS: { key: Filter; label: string; test: (i: IndexItem) => boolean }[] = [
  { key: 'featured', label: 'Featured', test: i => i.isFeatured === true },
  { key: 'all', label: 'All', test: () => true },
  { key: 'cited', label: 'Cited', test: i => i.isCited === true },
];

function isFilter(value: string | null): value is Filter {
  return value === 'featured' || value === 'all' || value === 'cited';
}

interface FilterableIndexProps {
  items: IndexItem[];
  defaultFilter?: Filter;
}

const ALL_TYPES = 'all';
const TYPE_ORDER = ['Book', 'Paper', 'Report', 'Declaration', 'Article', 'Standard'];
const typeKey = (label: string) => label.toLowerCase().replace(/\s+/g, '-');

const PILL = 'rounded-full border px-3 py-1 text-sm font-medium transition-colors';
const PILL_ON = 'border-indigo-600 bg-indigo-600 text-white';
const PILL_OFF = 'border-gray-300 bg-white text-gray-700 hover:border-gray-400';

/**
 * Client-side filtered list. Every item is rendered into the DOM regardless of
 * the active filters (so the full set is crawlable and visible without JS); the
 * filters only toggle row visibility. Two filters combine: the rating
 * (Featured / All / Cited) and, when the list holds more than one type, the
 * type (Book, Paper, Report, ...). Both are mirrored to query params
 * (`?filter=`, `?type=`) via the History API for shareable views.
 *
 * The type row is an interim step: how the library is filtered and sorted is
 * to be reviewed as a pattern in the design pass.
 */
export default function FilterableIndex({ items, defaultFilter = 'featured' }: FilterableIndexProps) {
  const [filter, setFilter] = useState<Filter>(defaultFilter);
  const [type, setType] = useState<string>(ALL_TYPES);

  // The types present in this list, in the library's own order; a type not in
  // that order comes last, as it first appears.
  const present = [...new Set(items.map(i => i.typeLabel).filter((t): t is string => !!t))];
  const rank = (t: string) => { const i = TYPE_ORDER.indexOf(t); return i === -1 ? TYPE_ORDER.length : i; };
  const types = present.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map(x => x.t);
  const showTypes = types.length > 1;

  // Seed from the URL on mount, so a shared `?filter=` link opens in that view.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const param = params.get('filter');
    if (isFilter(param)) setFilter(param);
    const typeParam = params.get('type');
    if (typeParam) setType(typeParam);
  }, []);

  function selectType(next: string) {
    setType(next);
    const url = new URL(window.location.href);
    if (next === ALL_TYPES) url.searchParams.delete('type');
    else url.searchParams.set('type', next);
    window.history.replaceState(null, '', url);
  }

  function select(next: Filter) {
    setFilter(next);
    const url = new URL(window.location.href);
    if (next === defaultFilter) url.searchParams.delete('filter');
    else url.searchParams.set('filter', next);
    window.history.replaceState(null, '', url);
  }

  // An unknown `?type=` (a type this list does not hold) is read as all types.
  const activeType = showTypes && types.some(t => typeKey(t) === type) ? type : ALL_TYPES;
  const typeTest = (i: IndexItem) => activeType === ALL_TYPES || (!!i.typeLabel && typeKey(i.typeLabel) === activeType);
  const ratingTest = FILTERS.find(f => f.key === filter)!.test;

  // Each row's counts are taken within the other row's choice, so a pill says
  // how many entries pressing it would show.
  const counts = Object.fromEntries(
    FILTERS.map(f => [f.key, items.filter(i => f.test(i) && typeTest(i)).length]),
  ) as Record<Filter, number>;
  const rated = items.filter(ratingTest);

  const activeTest = (i: IndexItem) => ratingTest(i) && typeTest(i);
  const visibleCount = items.filter(activeTest).length;

  return (
    <div>
      <div role="group" aria-label="Filter library entries" className={`not-prose flex flex-wrap gap-2 ${showTypes ? 'mb-3' : 'mb-6'}`}>
        {FILTERS.map(f => {
          const active = f.key === filter;
          return (
            <button
              key={f.key}
              type="button"
              onClick={() => select(f.key)}
              aria-pressed={active}
              className={`${PILL} ${active ? PILL_ON : PILL_OFF}`}
            >
              {f.label}
              <span className={`ml-1.5 text-xs ${active ? 'text-indigo-100' : 'text-gray-400'}`}>
                {counts[f.key]}
              </span>
            </button>
          );
        })}
      </div>

      {showTypes && (
        <div role="group" aria-label="Filter library entries by type" className="not-prose mb-6 flex flex-wrap gap-2">
          {[{ key: ALL_TYPES, label: 'All types', count: rated.length },
            ...types.map(t => ({ key: typeKey(t), label: t, count: rated.filter(i => i.typeLabel === t).length }))].map(t => {
            const active = t.key === activeType;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => selectType(t.key)}
                aria-pressed={active}
                className={`${PILL} ${active ? PILL_ON : PILL_OFF}`}
              >
                {t.label}
                <span className={`ml-1.5 text-xs ${active ? 'text-indigo-100' : 'text-gray-400'}`}>{t.count}</span>
              </button>
            );
          })}
        </div>
      )}

      {visibleCount === 0 ? (
        <p className="text-sm text-gray-500 italic">No entries match this filter yet.</p>
      ) : null}

      <ul className="divide-y divide-gray-200 border-t border-gray-200">
        {items.map(item => (
          <li key={item.url} hidden={!activeTest(item)} className="py-4">
            <Link href={item.url} className="group block">
              <div className="flex items-start justify-between gap-3">
                <span className="min-w-0 text-lg font-medium text-gray-900 group-hover:text-indigo-700">
                  {item.title}
                </span>
                <div className="not-prose flex shrink-0 flex-wrap justify-end gap-2 pt-1">
                  {item.typeLabel && (
                    <span className="rounded border border-gray-200 bg-gray-50 px-1.5 py-0.5 text-xs font-medium text-gray-600">
                      {item.typeLabel}
                    </span>
                  )}
                  {item.ours && (
                    <span className="rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">
                      Co-Goods
                    </span>
                  )}
                  {item.isFeatured && (
                    <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-xs font-medium text-amber-700">
                      Featured
                    </span>
                  )}
                  {item.isCited && (
                    <span className="rounded border border-indigo-200 bg-indigo-50 px-1.5 py-0.5 text-xs font-medium text-indigo-700">
                      Cited
                    </span>
                  )}
                </div>
              </div>
              {(item.authors?.length || item.venue || item.published) && (
                <div className="mt-0.5 text-sm text-gray-500">
                  {[item.authors?.join(', '), item.venue, item.published]
                    .filter(Boolean)
                    .join(' · ')}
                </div>
              )}
              {item.summary && (
                <div className="mt-1 text-sm text-gray-600">{item.summary}</div>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

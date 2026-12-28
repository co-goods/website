import Link from 'next/link';
import { resolveAuthorRef, resolveRef, ResolvedRef } from '@/lib/content/refs';
import { contributorsOf } from '@/lib/content/fields';

// What we record about our own entry, as distinct from the thing the entry is
// about: who is responsible for it now (the person to reach out to), who has
// worked on it and how, how far along it is, and when it was written and last
// changed. Shown as one block at the foot of every entry page, set apart from
// the page's own content.
//
// Provisional: where this block sits and how it looks are placeholders until
// the design pass decides its proper home on each kind of page.

const STAGE_LABELS: Record<string, string> = {
  stub: 'Stub',
  draft: 'Draft',
  reviewed: 'Reviewed',
};

function day(value: unknown): string | null {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}/.test(value) ? value.slice(0, 10) : null;
}

function RefLink({ entry }: { entry: ResolvedRef }) {
  return entry.exists ? (
    <Link href={entry.url} className="text-indigo-700 hover:underline">{entry.label}</Link>
  ) : (
    <span className="text-gray-600">{entry.label}</span>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-2 py-1">
      <dt className="text-xs uppercase tracking-wide text-gray-500 self-baseline">{label}</dt>
      <dd className="text-gray-800">{children}</dd>
    </div>
  );
}

export default function EntryBlock({ frontmatter }: { frontmatter: Record<string, unknown> }) {
  const editor = typeof frontmatter.editor === 'string' && frontmatter.editor.trim() ? frontmatter.editor.trim() : null;

  // One line per contributor, with every part they played.
  const bySlug = new Map<string, string[]>();
  for (const c of contributorsOf(frontmatter)) {
    const roles = bySlug.get(c.slug) ?? [];
    for (const role of c.roles) if (!roles.includes(role)) roles.push(role);
    bySlug.set(c.slug, roles);
  }
  const contributors = [...bySlug].map(([slug, roles]) => ({ ref: resolveAuthorRef(slug), roles }));

  const stage = typeof frontmatter.stage === 'string' ? STAGE_LABELS[frontmatter.stage] : undefined;
  const created = day(frontmatter.created);
  const updated = day(frontmatter.updated);
  if (!editor && contributors.length === 0 && !stage && !created && !updated) return null;

  return (
    <aside className="not-prose mt-12 rounded-lg border border-gray-200 bg-gray-50 px-5 py-4 text-sm" aria-label="About this entry">
      <h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">About this entry</h2>
      <dl>
        {editor && (
          <Row label="Editor">
            <RefLink entry={resolveRef('people', editor)} />
          </Row>
        )}
        {contributors.length > 0 && (
          <Row label="Contributors">
            <ul className="flex flex-wrap gap-x-4 gap-y-1">
              {contributors.map(({ ref, roles }) => (
                <li key={ref.url}>
                  <RefLink entry={ref} />
                  {roles.length > 0 && <span className="ml-1 text-gray-500">({roles.join(', ')})</span>}
                </li>
              ))}
            </ul>
          </Row>
        )}
        {stage && <Row label="Stage">{stage}</Row>}
        {created && <Row label="Created">{created}</Row>}
        {updated && <Row label="Updated">{updated}</Row>}
      </dl>
    </aside>
  );
}

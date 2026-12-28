import Link from 'next/link';
import { libraryWorksFor, resolveRef, resolveAuthorRef, resolveQualifiedRef, ResolvedRef } from '@/lib/content/refs';
import { CollectionName } from '@/lib/content/collections';
import { allTags } from '@/lib/content/glossary';
import LicenseBadge from '@/components/LicenseBadge';

// ---------- DraftBanner ----------

// Render a maturity indicator for early-stage content. The stage ladder is
// stub → draft → entry (entry shows nothing; the older `published` reads as
// entry). URLs stay stable across stage transitions; the banner is the only
// presentation difference. An archived record shows the archived banner instead.
export function DraftBanner({ stage, status }: { stage?: unknown; status?: unknown }) {
  if (status === 'archived') {
    return (
      <div className="mb-6 rounded border border-gray-300 bg-gray-100 px-4 py-3 text-sm text-gray-700">
        <span className="font-semibold">Archived</span>
        <span className="mx-1">·</span>
        <span>This record is no longer maintained. It is kept so that links to it keep working.</span>
      </div>
    );
  }
  if (stage === 'stub') {
    return (
      <div className="mb-6 rounded border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-700">
        <span className="font-semibold">Stub</span>
        <span className="mx-1">·</span>
        <span>Outline only - this page is a placeholder for work that&apos;s coming.</span>
      </div>
    );
  }
  if (stage === 'draft') {
    return (
      <div className="mb-6 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <span className="font-semibold">Draft</span>
        <span className="mx-1">·</span>
        <span>Work in progress. Open for feedback and contributions.</span>
      </div>
    );
  }
  return null;
}

// ---------- ExampleBanner ----------

// Items with `is_example: true` are template-exercise content, not claims of
// research-domain status. Useful while the seed content is dummy.
export function ExampleBanner({ example }: { example?: unknown }) {
  if (example !== true) return null;
  return (
    <div className="mb-6 rounded border border-gray-300 bg-gray-50 px-4 py-2 text-xs text-gray-600">
      Example content - used to exercise the template; not real research material.
    </div>
  );
}

// ---------- TagList ----------

export function TagList({ tags }: { tags?: unknown }) {
  if (!Array.isArray(tags) || tags.length === 0) return null;
  const knownTags = new Set(allTags().map(e => e.slug));
  return (
    <ul className="not-prose flex flex-wrap gap-2 my-3" data-hovercard>
      {tags.map((t) => {
        const slug = String(t);
        // Only a glossary entry flagged as a tag has a tag page; anything else
        // shows as plain text (and is on the build's warnings list).
        if (!knownTags.has(slug)) {
          return (
            <li key={slug}>
              <span className="inline-block rounded-full border border-gray-200 px-3 py-1 text-xs text-gray-500">{slug}</span>
            </li>
          );
        }
        return (
          <li key={slug}>
            <Link
              href={`/tags/${slug}`}
              className="inline-block rounded-full bg-gray-100 hover:bg-gray-200 px-3 py-1 text-xs text-gray-700"
            >
              {slug}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

// ---------- AuthorList ----------

// authors / contributors / editors / designers / reviewers - all resolve to
// people/<slug>.
export function PeopleList({
  label,
  slugs,
}: {
  label: string;
  slugs?: unknown;
}) {
  if (!Array.isArray(slugs) || slugs.length === 0) return null;
  const refs = slugs.map((s) => resolveRef('people', String(s)));
  return (
    <RefRow label={label} refs={refs} />
  );
}

// Authors of a library item: each slug is a person or, when the work credits
// an organisation as its author, an organisation.
export function AuthorList({ label = 'Authors', slugs }: { label?: string; slugs?: unknown }) {
  if (!Array.isArray(slugs) || slugs.length === 0) return null;
  const refs = slugs.map((s) => resolveAuthorRef(String(s)));
  return <RefRow label={label} refs={refs} />;
}

// ---------- LibraryWorksSection ----------

// The library works that credit a person or an organisation, found from the
// works themselves (their `authors:` and `publisher:`), with the role beside
// each. Shown on person and organisation pages.
const LIBRARY_ROLE_LABELS: Record<string, string> = { author: 'author', publisher: 'publisher' };

export function LibraryWorksSection({ slug }: { slug: string }) {
  const works = slug ? libraryWorksFor(slug) : [];
  if (works.length === 0) return null;
  return (
    <section className="not-prose mt-8">
      <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">In the library</h2>
      <ul className="list-disc pl-5 space-y-1 text-gray-800">
        {works.map((w) => (
          <li key={w.url}>
            <Link href={w.url} className="text-indigo-700 hover:underline">{w.label}</Link>
            <span className="ml-2 text-sm text-gray-500">{w.roles.map(r => LIBRARY_ROLE_LABELS[r]).join(', ')}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ---------- SourceList ----------

// `sources:` references library entries by slug.
export function SourceList({ slugs }: { slugs?: unknown }) {
  if (!Array.isArray(slugs) || slugs.length === 0) return null;
  const refs = slugs.map((s) => resolveRef('library', String(s)));
  return <RefRow label="Sources" refs={refs} />;
}

// ---------- ObservationList / InsightList / HypothesisList ----------

export function CollectionRefList({
  label,
  collection,
  slugs,
}: {
  label: string;
  // Accepts `'library'` as a virtual lookup across books/papers/articles/standards/publications.
  collection: CollectionName | 'library';
  slugs?: unknown;
}) {
  if (!Array.isArray(slugs) || slugs.length === 0) return null;
  const refs = slugs.map((s) => resolveRef(collection, String(s)));
  return <RefRow label={label} refs={refs} />;
}

// ---------- RelatedList ----------

// `related:` carries qualified-path entries like "glossary/<slug>". Bare
// entries fall through to /topics/<slug>.
export function RelatedList({ entries }: { entries?: unknown }) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const refs = entries.map((e) => resolveQualifiedRef(String(e)));
  return <RefRow label="Related" refs={refs} />;
}

// ---------- Shared: RefRow ----------

function RefRow({ label, refs }: { label: string; refs: ResolvedRef[] }) {
  return (
    <div className="not-prose flex flex-wrap items-baseline gap-x-2 gap-y-1 my-2 text-sm">
      <span className="text-xs uppercase tracking-wide text-gray-500">{label}</span>
      <ul className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        {refs.map((r) => (
          <li key={r.url}>
            <Link
              href={r.url}
              className={
                r.exists
                  ? 'text-indigo-700 hover:underline'
                  : 'text-gray-500 italic hover:underline'
              }
              title={r.exists ? undefined : 'Unresolved link'}
            >
              {r.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ---------- FrontmatterMeta ----------

// Compact metadata row for the article header: type, updated date, status.
export function FrontmatterMeta({
  frontmatter,
}: {
  frontmatter: Record<string, unknown>;
}) {
  const updated = typeof frontmatter.updated === 'string' ? frontmatter.updated.slice(0, 10) : null;
  const published = typeof frontmatter.published_at === 'string' ? frontmatter.published_at.slice(0, 10) : null;
  // The collection label is already shown by ArticleShell's eyebrow; this line
  // is just the date (the `type` field was retired in taxonomy v1).
  if (!published && !updated) return null;

  return (
    <div className="not-prose mb-3 flex flex-wrap items-baseline gap-x-3 text-xs uppercase tracking-wide text-gray-500">
      {published ? <span>Published {published}</span> : <span>Updated {updated}</span>}
    </div>
  );
}

// ---------- LicenseLine ----------

// Renders an item's per-item `license:` override (an SPDX id) as a linked
// badge. Absent license = nothing (the item inherits the collection default).
export function LicenseLine({ license, url }: { license?: unknown; url?: unknown }) {
  if (typeof license !== 'string' || !license.trim()) return null;
  return (
    <div className="not-prose mt-3">
      <LicenseBadge spdx={license} url={typeof url === 'string' ? url : undefined} label="Licensed" />
    </div>
  );
}

// ---------- Summary ----------

export function Summary({ summary }: { summary?: unknown }) {
  if (typeof summary !== 'string' || !summary.trim()) return null;
  return <p className="not-prose mb-6 text-lg text-gray-700">{summary}</p>;
}

// ---------- Breadcrumb ----------

// A clickable trail derived from the page's URL path. `segments` is the full
// path including the current slug; the trail is every segment *except* the last
// (the current page), each linking to its cumulative path
// (e.g. Resources › Library › Papers).
export function Breadcrumb({ segments }: { segments: string[] }) {
  // Drop the last segment - it's the current page (shown as the H1).
  const crumbs = segments.slice(0, -1);
  const humanize = (s: string) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <nav className="not-prose mb-3 flex flex-wrap items-center gap-x-1.5 text-sm text-gray-500" aria-label="Breadcrumb">
      <Link href="/" className="hover:text-indigo-700 inline-flex items-center" aria-label="Home">
        <svg viewBox="0 0 20 20" fill="currentColor" className="h-4 w-4" aria-hidden="true">
          <path d="M10.707 2.293a1 1 0 0 0-1.414 0l-7 7A1 1 0 0 0 3 11h1v6a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-3h2v3a1 1 0 0 0 1 1h3a1 1 0 0 0 1-1v-6h1a1 1 0 0 0 .707-1.707l-7-7Z" />
        </svg>
      </Link>
      {crumbs.map((seg, i) => {
        const href = '/' + crumbs.slice(0, i + 1).join('/');
        return (
          <span key={href} className="flex items-center gap-x-1.5">
            <span className="text-gray-300">›</span>
            <Link href={href} className="hover:text-indigo-700 hover:underline">
              {humanize(seg)}
            </Link>
          </span>
        );
      })}
    </nav>
  );
}

// ---------- RelevanceSection ----------

// The node's "why it matters to us", authored in the `relevance:` frontmatter
// and pre-rendered through markdown (so emphasis and wikilinks resolve). Shown
// under a labelled heading that matches the body's section headings (it lives in
// the same `prose` context); the frontmatter is the single source of truth.
export function RelevanceSection({ html }: { html?: string }) {
  if (!html || !html.trim()) return null;
  return (
    <section className="prose prose-slate max-w-none mt-8">
      <h2>Relevance to Co-Goods</h2>
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </section>
  );
}

// ---------- RelatedSection ----------

// Full-width "Related" section at the foot of a page, built from the `related:`
// frontmatter. The heading matches the body's section headings; the links are
// styled (unresolved links show muted + italic).
export function RelatedSection({ entries }: { entries?: unknown }) {
  if (!Array.isArray(entries) || entries.length === 0) return null;
  const refs = entries.map((e) => resolveQualifiedRef(String(e)));
  return (
    <section className="prose prose-slate max-w-none mt-8">
      <h2>Related</h2>
      <ul className="not-prose space-y-1">
        {refs.map((r) => (
          <li key={r.url}>
            <Link
              href={r.url}
              className={r.exists ? 'text-indigo-700 hover:underline' : 'text-gray-500 italic hover:underline'}
              title={r.exists ? undefined : 'Unresolved link'}
            >
              {r.label}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

import Link from 'next/link';
import { TocEntry } from '@/lib/markdown';
import ArticleShell from './ArticleShell';
import LicenseBadge from '@/components/LicenseBadge';
import { resolvePublisherRef } from '@/lib/content/refs';
import type { OverlaySlots } from '@/lib/overlays';
import {
  AuthorList,
  DraftBanner,
  ExampleBanner,
  PeopleList,
  RelatedSection,
  RelevanceSection,
  TagList,
} from './atoms';

interface LibraryEntryProps {
  segments: string[];
  frontmatter: Record<string, unknown>;
  html: string;
  toc: TocEntry[];
  overlay?: OverlaySlots | null;
  editUrl?: string;
  discord?: string;
  relevanceHtml?: string;
  // `key_points` rendered as inline markdown (licence chips, wikilinks,
  // emphasis), one HTML string per point.
  keyPointsHtml?: string[];
}

const KNOWN_TYPES: Record<string, string> = {
  book: 'Book',
  paper: 'Paper',
  report: 'Report',
  declaration: 'Declaration',
  standard: 'Standard',
  podcast: 'Podcast',
  'podcast-episode': 'Podcast episode',
  article: 'Article',
  post: 'Post',
  video: 'Video',
  course: 'Course',
  publication: 'Publication',
};

type BadgeTone = 'cited' | 'featured' | 'peer';

const BADGE_STYLES: Record<BadgeTone, string> = {
  cited: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  featured: 'bg-amber-50 text-amber-700 border-amber-200',
  peer: 'bg-emerald-50 text-emerald-700 border-emerald-200',
};

function Badge({ children, tone }: { children: React.ReactNode; tone: BadgeTone }) {
  return (
    <span className={`not-prose inline-block rounded border px-2 py-0.5 text-xs font-medium ${BADGE_STYLES[tone]}`}>
      {children}
    </span>
  );
}

// `identifiers:` is a list of { type, value } pairs. The known types link to
// their resolver; any other type (an issuer's own reference, say) is shown as
// text under its own name.
const IDENTIFIER_TYPES: Record<string, { label: string; href?: (v: string) => string }> = {
  doi: { label: 'DOI', href: v => `https://doi.org/${v.replace(/^https?:\/\/(dx\.)?doi\.org\//, '')}` },
  isbn: { label: 'ISBN' },
  issn: { label: 'ISSN', href: v => `https://portal.issn.org/resource/ISSN/${v}` },
  arxiv: { label: 'arXiv', href: v => `https://arxiv.org/abs/${v.replace(/^arxiv:/i, '')}` },
  handle: { label: 'Handle', href: v => `https://hdl.handle.net/${v.replace(/^https?:\/\/hdl\.handle\.net\//, '')}` },
  'publisher-reference': { label: 'Publisher reference' },
};

interface Identifier { label: string; value: string; href?: string }

function readIdentifiers(raw: unknown): Identifier[] {
  if (!Array.isArray(raw)) return [];
  const out: Identifier[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const { type, value } = item as Record<string, unknown>;
    if (typeof type !== 'string' || !type.trim() || value == null) continue;
    const v = String(value).trim();
    if (!v) continue;
    const known = IDENTIFIER_TYPES[type.trim().toLowerCase()];
    const label = known?.label ?? type.trim().charAt(0).toUpperCase() + type.trim().slice(1).replace(/-/g, ' ');
    out.push({ label, value: v, href: known?.href?.(v) });
  }
  return out;
}

function MetaRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[8rem_1fr] gap-2 py-1.5 border-b border-gray-100 text-sm">
      <dt className="text-gray-500 uppercase tracking-wide text-xs self-center">{label}</dt>
      <dd className="text-gray-900">{children}</dd>
    </div>
  );
}

export default function LibraryEntry({ segments, frontmatter, html, toc, overlay, editUrl, discord, relevanceHtml, keyPointsHtml }: LibraryEntryProps) {
  const title =
    (typeof frontmatter.title === 'string' && frontmatter.title) ||
    (typeof frontmatter.name === 'string' && frontmatter.name) ||
    segments[segments.length - 1] ||
    'Library entry';

  // Taxonomy v1 retired `type:` in favour of `template:`; fall back to it so the
  // eyebrow reads "Book"/"Paper"/"Standard" rather than "item".
  const type =
    (typeof frontmatter.type === 'string' && frontmatter.type) ||
    (typeof frontmatter.template === 'string' && frontmatter.template) ||
    'item';
  const typeLabel = KNOWN_TYPES[type] || type;

  const publisher = typeof frontmatter.publisher === 'string' ? frontmatter.publisher : null;
  // Resolve the publisher slug to its name + URL: an organisation, else a person,
  // else a legacy library publisher record.
  const publisherRef = publisher ? resolvePublisherRef(publisher) : null;
  const year = frontmatter.year != null ? String(frontmatter.year) : null;
  const isbn = typeof frontmatter.isbn === 'string' ? frontmatter.isbn : null;
  const identifiers = readIdentifiers(frontmatter.identifiers);
  const url = typeof frontmatter.url === 'string' ? frontmatter.url : null;
  const serial = typeof frontmatter.serial === 'string' ? frontmatter.serial : null;
  const lang = typeof frontmatter.language === 'string' ? frontmatter.language : null;
  const methodology = typeof frontmatter.methodology === 'string' ? frontmatter.methodology : null;

  const keyPoints = keyPointsHtml ?? [];

  // The described work's own license (third-party), distinct from our content's
  // license. Rendered as an SPDX chip when set (the library three-layer model).
  const workLicense = typeof frontmatter.work_license === 'string' ? frontmatter.work_license : null;

  const isCited = frontmatter['is-cited'] === true;
  const isFeatured = frontmatter['is-featured'] === true;
  const peerReviewed = frontmatter.peer_reviewed === true;
  const openAccess = frontmatter.open_access === true;

  return (
    <ArticleShell collection="library" segments={segments} toc={toc} overlay={overlay} editUrl={editUrl} discord={discord}
      header={
        <>
          <div className="mb-3 not-prose flex flex-wrap items-baseline gap-x-3 text-xs uppercase tracking-wide text-gray-500">
            <span>{typeLabel}</span>
            {year && <span>· {year}</span>}
            {serial && <span>· {serial}</span>}
            {lang && <span>· {lang}</span>}
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">{title as string}</h1>
          <ExampleBanner example={frontmatter.example} />
          <DraftBanner stage={frontmatter.stage} status={frontmatter.status} />

          <div className="not-prose flex flex-wrap gap-2 mb-4">
            {isCited && <Badge tone="cited">Cited</Badge>}
            {isFeatured && <Badge tone="featured">Featured</Badge>}
            {peerReviewed && <Badge tone="peer">Peer-reviewed</Badge>}
            {openAccess && <Badge tone="peer">Open access</Badge>}
          </div>

          <AuthorList slugs={frontmatter.authors} />

          <PeopleList label="Contributed by" slugs={frontmatter.contributors} />

          <dl className="not-prose mt-6 mb-6 border-t border-gray-100">
            {publisherRef && (
              <MetaRow label="Publisher">
                {publisherRef.exists ? (
                  <Link href={publisherRef.url} className="text-indigo-700 hover:underline">{publisherRef.label}</Link>
                ) : (
                  publisherRef.label
                )}
              </MetaRow>
            )}
            {isbn && <MetaRow label="ISBN">{isbn}</MetaRow>}
            {identifiers.map((id, i) => (
              <MetaRow key={`${id.label}-${i}`} label={id.label}>
                {id.href ? (
                  <a href={id.href} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline break-all">{id.value}</a>
                ) : (
                  id.value
                )}
              </MetaRow>
            ))}
            {workLicense && (
              <MetaRow label="License">
                <LicenseBadge spdx={workLicense} />
              </MetaRow>
            )}
            {url && (
              <MetaRow label="Source">
                <a href={url} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline break-all">
                  {url}
                </a>
              </MetaRow>
            )}
            {methodology && <MetaRow label="Methodology">{methodology}</MetaRow>}
          </dl>

          <TagList tags={frontmatter.tags} />

          {keyPoints.length > 0 && (
            <section className="mt-6">
              <h2 className="text-lg font-semibold text-gray-900 mb-2">Key points</h2>
              <ul className="list-disc pl-5 space-y-1 text-gray-800">
                {keyPoints.map((p, i) => <li key={i} dangerouslySetInnerHTML={{ __html: p }} />)}
              </ul>
            </section>
          )}

        </>
      }
    >
      {html.trim() && (
        <div className="prose prose-slate max-w-none mt-8" dangerouslySetInnerHTML={{ __html: html }} />
      )}
      <RelevanceSection html={relevanceHtml} />
      <RelatedSection entries={frontmatter.related} />
    </ArticleShell>
  );
}

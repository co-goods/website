import { TocEntry } from '@/lib/markdown';
import ArticleShell from './ArticleShell';
import type { OverlaySlots } from '@/lib/overlays';
import {
  DraftBanner,
  ExampleBanner,
  LicenseLine,
  PeopleList,
  RelatedList,
  Summary,
  TagList,
} from './atoms';

interface JournalEntryProps {
  segments: string[];
  frontmatter: Record<string, unknown>;
  html: string;
  toc: TocEntry[];
  overlay?: OverlaySlots | null;
  editUrl?: string;
  discord?: string;
}

const KIND_LABELS: Record<string, string> = { essay: 'Essay', post: 'Post', note: 'Note' };

// One layout for the journal: essays, posts and notes differ only by `kind`.
export default function JournalEntry({ segments, frontmatter, html, toc, overlay, editUrl, discord }: JournalEntryProps) {
  const title =
    (typeof frontmatter.title === 'string' && frontmatter.title) ||
    segments[segments.length - 1] ||
    'Journal';

  const kind = typeof frontmatter.kind === 'string' ? KIND_LABELS[frontmatter.kind] ?? frontmatter.kind : 'Journal';
  const series = typeof frontmatter.series === 'string' && frontmatter.series.trim() ? frontmatter.series : null;
  const published = typeof frontmatter.published_at === 'string' || frontmatter.published_at instanceof Date
    ? String(frontmatter.published_at instanceof Date ? frontmatter.published_at.toISOString() : frontmatter.published_at).slice(0, 10)
    : null;
  const image = frontmatter.image && typeof frontmatter.image === 'object' ? (frontmatter.image as Record<string, unknown>) : null;
  const cover = image && typeof image.source === 'string' && image.source.trim() ? image.source : null;

  return (
    <ArticleShell collection="journal" segments={segments} toc={toc} overlay={overlay} editUrl={editUrl} discord={discord}
      header={
        <>
          <div className="not-prose mb-3 flex flex-wrap items-baseline gap-x-3 text-xs uppercase tracking-wide text-gray-500">
            <span>{kind}</span>
            {published && <span>· {published}</span>}
            {series && <span>· {series}</span>}
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">{title as string}</h1>
          <ExampleBanner example={frontmatter.is_example} />
          <DraftBanner stage={frontmatter.stage} status={frontmatter.status} />
          {cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={cover} alt="" className="not-prose w-full rounded mb-6" />
          )}
          <Summary summary={frontmatter.description} />
          <PeopleList label="By" slugs={frontmatter.authors} />
          <PeopleList label="Contributed by" slugs={frontmatter.contributors} />
          <TagList tags={frontmatter.tags} />
          <RelatedList entries={frontmatter.related} />
          <LicenseLine license={frontmatter.license} url={frontmatter.license_url} />
        </>
      }
    >
      <div className="prose prose-slate max-w-none mt-8" dangerouslySetInnerHTML={{ __html: html }} />
    </ArticleShell>
  );
}

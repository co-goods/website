import Link from 'next/link';
import { TocEntry } from '@/lib/markdown';
import ArticleShell from './ArticleShell';
import type { OverlaySlots } from '@/lib/overlays';
import {
  CollectionRefList,
  DraftBanner,
  ExampleBanner,
  LicenseLine,
  PeopleList,
  Summary,
  TagList,
} from './atoms';
import { allWorks, isReport, WORK_KIND_LABELS } from '@/lib/content/works';

interface WorkDetailProps {
  segments: string[];          // ['resources', 'works', <slug>, <version>?]
  frontmatter: Record<string, unknown>;
  html: string;
  toc: TocEntry[];
  overlay?: OverlaySlots | null;
  editUrl?: string;
  discord?: string;
}

// A work: the manifesto or a report. Reports can have several versions; the
// page names the version shown and links the others. A report lists the
// hypotheses it tests (each hypothesis shows it as "Tested in").
export default function WorkDetail({ segments, frontmatter, html, toc, overlay, editUrl, discord }: WorkDetailProps) {
  const slug = segments[2] ?? '';
  const work = allWorks().find(w => w.slug === slug);
  const shownVersion = segments[3] ?? work?.version;

  const title =
    (typeof frontmatter.title === 'string' && frontmatter.title) || slug || 'Work';
  const kind = typeof frontmatter.kind === 'string' ? WORK_KIND_LABELS[frontmatter.kind] ?? frontmatter.kind : 'Work';
  const otherVersions = (work?.versions ?? []).filter(v => v !== shownVersion);

  return (
    <ArticleShell collection="works" segments={segments} toc={toc} overlay={overlay} editUrl={editUrl} discord={discord}
      header={
        <>
          <div className="not-prose mb-3 flex flex-wrap items-baseline gap-x-3 text-xs uppercase tracking-wide text-gray-500">
            <span>{kind}</span>
            {shownVersion && <span>· {shownVersion}</span>}
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-4">{title as string}</h1>
          <ExampleBanner example={frontmatter.is_example} />
          <DraftBanner stage={frontmatter.stage} status={frontmatter.status} />
          <Summary summary={frontmatter.description} />
          <PeopleList label="By" slugs={frontmatter.authors} />
          <PeopleList label="Contributed by" slugs={frontmatter.contributors} />
          {isReport(frontmatter) && (
            <div className="mt-2">
              <CollectionRefList label="Tests" collection="hypotheses" slugs={frontmatter.hypotheses} />
            </div>
          )}
          <TagList tags={frontmatter.tags} />
          {otherVersions.length > 0 && (
            <p className="not-prose mt-3 text-sm text-gray-600">
              Other versions:{' '}
              {otherVersions.map((v, i) => (
                <span key={v}>
                  {i > 0 && ', '}
                  <Link href={`/resources/works/${slug}/${v}`} className="text-indigo-700 hover:underline">{v}</Link>
                </span>
              ))}
            </p>
          )}
          <LicenseLine license={frontmatter.license} url={frontmatter.license_url} />
        </>
      }
    >
      <div className="prose prose-slate max-w-none mt-8" dangerouslySetInnerHTML={{ __html: html }} />
    </ArticleShell>
  );
}

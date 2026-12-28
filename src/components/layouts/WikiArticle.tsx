import { TocEntry } from '@/lib/markdown';
import ArticleShell from './ArticleShell';
import type { OverlaySlots } from '@/lib/overlays';
import {
  PeopleList,
  DraftBanner,
  ExampleBanner,
  FrontmatterMeta,
  RelatedSection,
  RelevanceSection,
  Summary,
  TagList,
} from './atoms';

interface WikiArticleProps {
  segments: string[];
  frontmatter: Record<string, unknown>;
  html: string;
  toc: TocEntry[];
  overlay?: OverlaySlots | null;
  editUrl?: string;
  discord?: string;
  relevanceHtml?: string;
}

export default function WikiArticle({ segments, frontmatter, html, toc, overlay, editUrl, discord, relevanceHtml }: WikiArticleProps) {
  const title =
    (typeof frontmatter.title === 'string' && frontmatter.title) ||
    segments[segments.length - 1] ||
    'Wiki article';

  return (
    <ArticleShell collection="wiki" segments={segments} toc={toc} overlay={overlay} editUrl={editUrl} discord={discord}
      header={
        <>
          <FrontmatterMeta frontmatter={frontmatter} />
          <h1 className="text-4xl font-bold text-gray-900 mb-4">{title as string}</h1>
          <ExampleBanner example={frontmatter.is_example} />
          <DraftBanner stage={frontmatter.stage} status={frontmatter.status} />
          <PeopleList label="Contributed by" slugs={frontmatter.contributors} />
          <Summary summary={frontmatter.description} />
          <TagList tags={frontmatter.tags} />
        </>
      }
    >
      <div className="prose prose-slate max-w-none mt-8" dangerouslySetInnerHTML={{ __html: html }} />
      <RelevanceSection html={relevanceHtml} />
      <RelatedSection entries={frontmatter.related} />
    </ArticleShell>
  );
}

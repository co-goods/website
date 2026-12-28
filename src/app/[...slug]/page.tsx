import { Metadata } from 'next';
import { notFound, permanentRedirect } from 'next/navigation';
import path from 'path';
import { readFrontmatter, readMarkdownFile } from '@/lib/content/reader.mjs';
import { resolveUrl } from '@/lib/content/resolver';
import { isCollectionEnabled, isIndexable, discordKeyForArea } from '@/site.config';
import { readAndRender, renderMarkdown } from '@/lib/markdown';
import { unwrapSoleParagraph } from '@/lib/renderSections';
import { renderPageSections } from '@/lib/renderSections';
import { SectionRenderer } from '@/components/sections/SectionRenderer';
import { loadOverlay } from '@/lib/overlays';
import {
  getCollectionIndex,
  getLibraryReadingIndex,
  getResearchAuthorsIndex,
  getLibraryPublishersIndex,
  getResearchReportsIndex,
  getResearchSourcesIndex,
  getResearchTagsIndex,
  getUmbrellaIndex,
} from '@/lib/content/index-data';
import { getTagsIndex, getTopicsIndex, getTagListing, getTopicHub, getGlossaryFacets } from '@/lib/content/concepts';
import { enumerateAllParams } from '@/lib/content/enumerate';
import { editUrlForContentFile } from '@/lib/content/source';
import { publisherOrganizationPath } from '@/lib/content/refs';
import { isListed, isRendered } from '@/lib/content/visibility';
import { getDocsTree, findPrevNext, docCrumbs, groupCrumbs, findGroup } from '@/lib/content/docs';
import ArticleLayout from '@/components/layouts/ArticleLayout';
import DocLayout from '@/components/layouts/DocLayout';
import DocCardListing from '@/components/docs/DocCardListing';
import PlainPageLayout from '@/components/layouts/PlainPageLayout';
import CollectionIndexLayout from '@/components/layouts/CollectionIndexLayout';
import LicenseBadge from '@/components/LicenseBadge';
import WantedPage from '@/components/layouts/WantedPage';
import EntryBlock from '@/components/EntryBlock';
import ContributeCallout from '@/components/sections/ContributeCallout';
import UmbrellaLandingLayout from '@/components/layouts/UmbrellaLandingLayout';
import WikiArticle from '@/components/layouts/WikiArticle';
import JournalEntry from '@/components/layouts/JournalEntry';
import WorkDetail from '@/components/layouts/WorkDetail';
import LibraryEntry from '@/components/layouts/LibraryEntry';
import InsightDetail from '@/components/layouts/InsightDetail';
import ObservationDetail from '@/components/layouts/ObservationDetail';
import HypothesisDetail from '@/components/layouts/HypothesisDetail';
import PersonProfile from '@/components/layouts/PersonProfile';
import OrganizationProfile from '@/components/layouts/OrganizationProfile';
import { DraftBanner } from '@/components/layouts/atoms';
import GlossaryTerm from '@/components/layouts/GlossaryTerm';

interface PageProps {
  params: Promise<{ slug: string[] }>;
}

export async function generateStaticParams() {
  return enumerateAllParams();
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const url = '/' + slug.join('/');
  // Every page is its own canonical, except a publisher's library page, which
  // shows the same record as its organisation page.
  const resolved = resolveUrl(slug);
  const alternates = {
    alternates: {
      canonical:
        resolved?.kind === 'derived' && resolved.view === 'library-publisher' && resolved.slug
          ? `/organizations/${resolved.slug}`
          : url,
    },
  };
  if (resolved?.kind === 'wanted' || resolved?.kind === 'redirect') {
    return { ...alternates, robots: { index: false, follow: false } };
  }
  // Archived and `listed: false` records stay reachable but are never indexed.
  if (resolved && (resolved.kind === 'page' || resolved.kind === 'standalone') && resolved.filepath.endsWith('.md')) {
    const fm = readFrontmatter(resolved.filepath);
    if (!isListed(fm)) return { ...alternates, robots: { index: false, follow: false } };
  }
  if (isIndexable(url)) {
    return alternates;
  }
  return {
    ...alternates,
    robots: { index: false, follow: false },
  };
}

export default async function CatchAll({ params }: PageProps) {
  const { slug } = await params;
  const resolved = resolveUrl(slug);
  if (!resolved) notFound();

  // The old URL of a renamed record.
  if (resolved.kind === 'redirect') permanentRedirect(resolved.to);

  // A record that is linked to but not written yet.
  if (resolved.kind === 'wanted') return <WantedPage wanted={resolved.wanted} segments={slug} />;

  // Plain-page standalones (manifesto, root CONTRIBUTING.md). Rendered via
  // PlainPageLayout - title + body, no collection chrome.
  if (resolved.kind === 'standalone') {
    const parsed = await readAndRender(resolved.filepath);
    const mergedFrontmatter =
      parsed.bodyTitle && !parsed.frontmatter.title
        ? { ...parsed.frontmatter, title: parsed.bodyTitle }
        : parsed.frontmatter;
    return (
      <PlainPageLayout
        frontmatter={mergedFrontmatter}
        html={parsed.rendered.html}
        editUrl={editUrlForContentFile(resolved.filepath)}
        discord={(typeof mergedFrontmatter.discord === 'string' ? mergedFrontmatter.discord : undefined) ?? discordKeyForArea(slug)}
      />
    );
  }

  // Docs root - render in the docs shell (sidebar tree + index listing).
  if (resolved.kind === 'umbrella' && resolved.name === 'docs') {
    const tree = getDocsTree();
    const cards = tree.groups.map(g => ({
      title: g.title,
      href: g.url,
      body: g.description ?? `${g.items.length} ${g.items.length === 1 ? 'document' : 'documents'}`,
      cta: 'Browse',
    }));
    return (
      <DocLayout tree={tree} currentUrl="/docs" crumbs={[{ label: 'Docs' }]}>
        <DocCardListing
          title="Docs"
          description="How Co-Goods works and how to take part."
          cards={cards}
        />
      </DocLayout>
    );
  }

  // Umbrella landings - /resources, /research, /docs, /resources/library
  if (resolved.kind === 'umbrella') {
    const data = getUmbrellaIndex(resolved.name);
    const reading = resolved.name === 'library' ? getLibraryReadingIndex() : undefined;
    return <UmbrellaLandingLayout name={resolved.name} data={data} reading={reading} />;
  }

  // Derived filter views - /research/sources, /research/tags, /research/authors
  if (resolved.kind === 'derived') {
    if (resolved.view === 'research-sources') {
      const data = getResearchSourcesIndex();
      return (
        <CollectionIndexLayout
          data={data}
          collectionName="books"
          segments={['research', 'sources']}
        />
      );
    }
    if (resolved.view === 'research-tags') {
      const data = getResearchTagsIndex();
      return (
        <CollectionIndexLayout
          data={data}
          collectionName="tags"
          segments={['research', 'tags']}
        />
      );
    }
    if (resolved.view === 'library-publisher' && resolved.slug) {
      const filepath = publisherOrganizationPath(resolved.slug);
      if (!filepath) notFound();
      const parsed = await readAndRender(filepath);
      const fm = parsed.frontmatter;
      const relevanceHtml =
        typeof fm.relevance === 'string' && fm.relevance.trim()
          ? (await renderMarkdown(fm.relevance)).html
          : undefined;
      return (
        <OrganizationProfile
          segments={slug}
          frontmatter={fm}
          html={parsed.rendered.html}
          toc={parsed.rendered.toc}
          editUrl={editUrlForContentFile(filepath)}
          discord={(typeof fm.discord === 'string' ? fm.discord : undefined) ?? discordKeyForArea(slug)}
          relevanceHtml={relevanceHtml}
        />
      );
    }
    if (resolved.view === 'research-reports') {
      return (
        <CollectionIndexLayout
          data={getResearchReportsIndex()}
          collectionName="works"
          segments={['research', 'reports']}
        />
      );
    }
    if (resolved.view === 'library-publishers') {
      return (
        <CollectionIndexLayout
          data={getLibraryPublishersIndex()}
          collectionName="organizations"
          segments={['resources', 'library', 'publishers']}
        />
      );
    }
    if (resolved.view === 'research-authors') {
      const data = getResearchAuthorsIndex();
      return (
        <CollectionIndexLayout
          data={data}
          collectionName="people"
          segments={['research', 'authors']}
        />
      );
    }
    if (resolved.view === 'tags-index') {
      return <CollectionIndexLayout data={getTagsIndex()} segments={['tags']} />;
    }
    if (resolved.view === 'topics-index') {
      return <CollectionIndexLayout data={getTopicsIndex()} segments={['topics']} />;
    }
    if (resolved.view === 'tag') {
      const data = getTagListing(resolved.slug!);
      if (!data) notFound();
      return <CollectionIndexLayout data={data} segments={['tags', resolved.slug!]} groupByType />;
    }
    if (resolved.view === 'topic') {
      const data = getTopicHub(resolved.slug!);
      if (!data) notFound();
      return <CollectionIndexLayout data={data} segments={['topics', resolved.slug!]} groupByType />;
    }
    notFound(); // exhaustive over derived views; also narrows `resolved` below
  }

  // Below: standard page / index resolution
  if (!isCollectionEnabled(resolved.collection.name)) {
    notFound();
  }

  if (resolved.kind === 'index') {
    // Docs collection / sub-collection index - docs shell + its listing.
    if (resolved.collection.urlPrefix.startsWith('/docs')) {
      const tree = getDocsTree();
      const group = findGroup(resolved.collection.name);
      const cards = group
        ? [
            ...group.items.map(it => ({ title: it.title, href: it.url, body: it.description })),
            ...group.subgroups.map(s => ({
              title: s.title,
              href: s.url,
              body: s.description ?? `${s.items.length} documents`,
              cta: 'Browse',
            })),
          ]
        : [];
      return (
        <DocLayout
          tree={tree}
          currentUrl={resolved.collection.urlPrefix}
          crumbs={groupCrumbs(resolved.collection.name)}
        >
          <DocCardListing
            title={group?.title ?? resolved.collection.name}
            description={group?.description}
            cards={cards}
          />
        </DocLayout>
      );
    }
    const data = getCollectionIndex(resolved.collection.name, resolved.innerSegments);
    const prefixSegments = resolved.collection.urlPrefix.replace(/^\//, '').split('/').filter(Boolean);
    return (
      <CollectionIndexLayout
        data={data}
        segments={[...prefixSegments, ...resolved.innerSegments]}
      />
    );
  }

  // resolved.kind === 'page'

  // Composed pages (the site-pages/ folder) are authored as sections,
  // same as the home page - render them through the section pipeline rather
  // than as a markdown article.
  if (resolved.collection.name === 'pages') {
    const page = readMarkdownFile(resolved.filepath);
    const sections = await renderPageSections(page.body);
    const pageLicense = page.frontmatter.license;
    return (
      <>
        <SectionRenderer sections={sections} />
        {typeof pageLicense === 'string' && pageLicense.trim() && (
          <div className="px-4 sm:px-6 lg:px-8 pb-12">
            <div className="mx-auto max-w-3xl">
              <LicenseBadge spdx={pageLicense} label="Page licensed" />
            </div>
          </div>
        )}
      </>
    );
  }

  const parsed = await readAndRender(resolved.filepath);
  // An unpublished record has no page.
  if (!isRendered(parsed.frontmatter)) notFound();

  // Merge bodyTitle as a frontmatter fallback if frontmatter.title is missing.
  // This avoids the duplicate-H1 issue: the layout's h1 uses the body's H1
  // text, and the H1 has already been stripped from the rendered body.
  const mergedFrontmatter =
    parsed.bodyTitle && !parsed.frontmatter.title
      ? { ...parsed.frontmatter, title: parsed.bodyTitle }
      : parsed.frontmatter;

  // Docs article - the docs shell (sidebar tree, breadcrumbs, prev/next, TOC)
  // around the prose body.
  if (resolved.collection.urlPrefix.startsWith('/docs')) {
    const tree = getDocsTree();
    const url = '/' + slug.join('/');
    const title =
      (typeof mergedFrontmatter.title === 'string' && mergedFrontmatter.title) ||
      resolved.innerSegments[resolved.innerSegments.length - 1] ||
      'Doc';
    const { prev, next } = findPrevNext(url);
    return (
      <DocLayout
        tree={tree}
        currentUrl={url}
        crumbs={docCrumbs(url)}
        toc={parsed.rendered.toc}
        prev={prev}
        next={next}
        footer={
          <>
            <EntryBlock frontmatter={mergedFrontmatter} />
            <ContributeCallout
              compact
              body="These docs are open."
              editUrl={editUrlForContentFile(resolved.filepath)}
              discord={(typeof mergedFrontmatter.discord === 'string' ? mergedFrontmatter.discord : undefined) ?? discordKeyForArea(slug)}
            />
          </>
        }
      >
        <h1 className="text-3xl font-bold text-gray-900 mb-6">{title}</h1>
        <DraftBanner stage={mergedFrontmatter.stage} status={mergedFrontmatter.status} />
        <div
          className="prose prose-slate max-w-none"
          dangerouslySetInnerHTML={{ __html: parsed.rendered.html }}
        />
      </DocLayout>
    );
  }

  // Overlay (splice) sections live parallel to the source at
  // overlays/<collection-folder>/<slug>.md in the website repo; absent for most pages.
  const overlaySlug = path.basename(resolved.filepath, '.md');
  const overlay = await loadOverlay(resolved.collection.folder, overlaySlug);

  const articleProps = {
    // Full URL path (incl. the slug) so layouts can render a breadcrumb; the
    // title fallback still uses the last segment (the slug).
    segments: slug,
    frontmatter: mergedFrontmatter,
    html: parsed.rendered.html,
    toc: parsed.rendered.toc,
    overlay,
    // Collection items are content-repo files - offer the edit + discuss links.
    editUrl: editUrlForContentFile(resolved.filepath),
    discord:
      (typeof mergedFrontmatter.discord === 'string' ? mergedFrontmatter.discord : undefined) ??
      discordKeyForArea(slug),
  };

  // Render the frontmatter `relevance` (why this node matters to us) through the
  // markdown pipeline so emphasis and wikilinks resolve; layouts show it under a
  // "Relevance to Co-Goods" heading. Only the layouts where relevance applies
  // (wiki, library, person, glossary) receive it.
  const relevanceHtml =
    typeof mergedFrontmatter.relevance === 'string' && mergedFrontmatter.relevance.trim()
      ? (await renderMarkdown(mergedFrontmatter.relevance)).html
      : undefined;

  switch (resolved.collection.layout) {
    case 'WikiArticle':
      return <WikiArticle {...articleProps} relevanceHtml={relevanceHtml} />;
    case 'JournalEntry':
      return <JournalEntry {...articleProps} />;
    case 'WorkDetail':
      return <WorkDetail {...articleProps} />;
    case 'LibraryEntry': {
      // Key points are written text like the body: render each through the
      // markdown pipeline so licence chips and wikilinks work in them too.
      const keyPointsHtml = await Promise.all(
        (Array.isArray(mergedFrontmatter.key_points) ? mergedFrontmatter.key_points : [])
          .filter(p => p != null && String(p).trim())
          .map(async p => unwrapSoleParagraph((await renderMarkdown(String(p), { publishersInLibrary: true })).html)),
      );
      return <LibraryEntry {...articleProps} relevanceHtml={relevanceHtml} keyPointsHtml={keyPointsHtml} />;
    }
    case 'InsightDetail':
      return <InsightDetail {...articleProps} />;
    case 'ObservationDetail':
      return <ObservationDetail {...articleProps} />;
    case 'HypothesisDetail':
      return <HypothesisDetail {...articleProps} />;
    case 'PersonProfile':
      return <PersonProfile {...articleProps} relevanceHtml={relevanceHtml} />;
    case 'OrganizationProfile':
      return <OrganizationProfile {...articleProps} relevanceHtml={relevanceHtml} />;
    case 'GlossaryTerm':
      return <GlossaryTerm {...articleProps} facets={getGlossaryFacets(slug[slug.length - 1])} relevanceHtml={relevanceHtml} />;
    default:
      return (
        <ArticleLayout
          collection={resolved.collection.name}
          {...articleProps}
        />
      );
  }
}

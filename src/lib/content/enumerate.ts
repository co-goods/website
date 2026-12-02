import fs from 'fs';
import path from 'path';
import { isCollectionEnabled } from '@/site.config';
import { collections, getCollection, CollectionName } from './collections';

import { CONTENT_ROOT } from './paths';
import { allGlossaryEntries, allTags, allTopics } from './glossary';
import { publisherOrganizationPath } from './refs';

function listMdSlugs(folder: string): string[] {
  if (!folder) return [];
  const dir = path.join(CONTENT_ROOT, folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.md') && !f.startsWith('template-') && !f.startsWith('_') && f !== 'INDEX.md')
    .map(f => f.replace(/\.md$/, ''));
}

function listBlogSlugs(): { slug: string }[] {
  const blogRoot = path.join(CONTENT_ROOT, 'blog');
  if (!fs.existsSync(blogRoot)) return [];
  const slugs: { slug: string }[] = [];
  for (const year of fs.readdirSync(blogRoot)) {
    const yearPath = path.join(blogRoot, year);
    if (!fs.statSync(yearPath).isDirectory()) continue;
    for (const month of fs.readdirSync(yearPath)) {
      const monthPath = path.join(yearPath, month);
      if (!fs.statSync(monthPath).isDirectory()) continue;
      for (const file of fs.readdirSync(monthPath)) {
        if (file.endsWith('.md')) {
          slugs.push({ slug: file.replace(/\.md$/, '') });
        }
      }
    }
  }
  return slugs;
}

function listReportPaths(): string[][] {
  const reportsRoot = path.join(CONTENT_ROOT, 'research', 'reports');
  if (!fs.existsSync(reportsRoot)) return [];
  const paths: string[][] = [];

  for (const slug of fs.readdirSync(reportsRoot)) {
    const slugDir = path.join(reportsRoot, slug);
    if (!fs.statSync(slugDir).isDirectory()) continue;
    const versions = fs.readdirSync(slugDir)
      .filter(v => v.startsWith('v') && fs.statSync(path.join(slugDir, v)).isDirectory())
      .sort();
    if (!versions.length) continue;

    paths.push([slug]);
    for (const v of versions) paths.push([slug, v]);
  }

  return paths;
}

// Convert a collection's urlPrefix into the param-array shape that Next.js's
// [...slug] route expects.
function urlToSlugSegments(url: string): string[] {
  return url.replace(/^\//, '').split('/').filter(Boolean);
}

// Enumerate all URL-segment arrays the catch-all route can render. Used by
// the route's generateStaticParams to pre-render every known content page
// at build time.
export function enumerateAllParams(): { slug: string[] }[] {
  const params: { slug: string[] }[] = [];

  // Umbrella / URL-grouping landings
  for (const grouping of ['thinking', 'resources', 'research', 'docs']) {
    if (isCollectionEnabled(grouping)) {
      params.push({ slug: [grouping] });
    }
  }
  if (isCollectionEnabled('books') || isCollectionEnabled('papers') ||
      isCollectionEnabled('publications') ||
      isCollectionEnabled('standards') || isCollectionEnabled('articles')) {
    params.push({ slug: ['resources', 'library'] });
  }

  // Bare-slug collections - enumerate each via its urlPrefix + folder
  const bareSlugCollections: CollectionName[] = [
    'wiki', 'essays',
    'observations', 'insights', 'hypotheses',
    'books', 'papers', 'publications', 'standards', 'articles',
    'contributing', 'guides', 'conventions', 'schemas', 'licensing',
    'people', 'organizations',
  ];
  for (const name of bareSlugCollections) {
    if (!isCollectionEnabled(name)) continue;
    const cfg = getCollection(name);
    if (!cfg) continue;
    const prefixSegments = urlToSlugSegments(cfg.urlPrefix);
    params.push({ slug: prefixSegments });
    for (const slug of listMdSlugs(cfg.folder)) {
      params.push({ slug: [...prefixSegments, slug] });
    }
  }

  // Glossary - letter-folders on disk, flat URLs.
  if (isCollectionEnabled('glossary')) {
    const prefix = urlToSlugSegments(collections.glossary.urlPrefix);
    params.push({ slug: prefix });
    for (const entry of allGlossaryEntries()) {
      params.push({ slug: [...prefix, entry.slug] });
    }
  }

  // Blog (flattened URL)
  if (isCollectionEnabled('blog')) {
    const prefix = urlToSlugSegments(collections.blog.urlPrefix);
    params.push({ slug: prefix });
    for (const { slug } of listBlogSlugs()) {
      params.push({ slug: [...prefix, slug] });
    }
  }

  // Reports (folder-per-version)
  if (isCollectionEnabled('reports')) {
    const prefix = urlToSlugSegments(collections.reports.urlPrefix);
    params.push({ slug: prefix });
    for (const reportPath of listReportPaths()) {
      params.push({ slug: [...prefix, ...reportPath] });
    }
  }

  // Plain-page standalones (rendered via PlainPage layout, not collection items).
  // The repo CONTRIBUTING.md is GitHub-only; the contribution entry is the
  // curated /community/contributing composed page.
  if (fs.existsSync(path.join(CONTENT_ROOT, 'thinking', 'manifesto.md'))) {
    params.push({ slug: ['thinking', 'manifesto'] });
  }

  // Composed pages - website/site-pages/**/<slug>.md served transparently, folder
  // path = URL path (site-pages/community/events.md → /community/events). home is
  // excluded; it's served at / by app/page.tsx, not /home.
  if (isCollectionEnabled('pages')) {
    const pagesRoot = path.join(process.cwd(), 'site-pages');
    const walkPages = (dir: string, prefix: string[]) => {
      if (!fs.existsSync(dir)) return;
      for (const f of fs.readdirSync(dir)) {
        const full = path.join(dir, f);
        if (fs.statSync(full).isDirectory()) {
          walkPages(full, [...prefix, f]);
        } else if (f.endsWith('.md')) {
          const segments = [...prefix, f.replace(/\.md$/, '')];
          if (segments.length === 1 && segments[0] === 'home') continue;
          params.push({ slug: segments });
        }
      }
    };
    walkPages(pagesRoot, []);
  }

  // /research/sources, /research/tags, /research/authors derived views
  if (isCollectionEnabled('research') || isCollectionEnabled('books') || isCollectionEnabled('papers')) {
    params.push({ slug: ['research', 'sources'] });
  }
  if (isCollectionEnabled('research') || isCollectionEnabled('tags')) {
    params.push({ slug: ['research', 'tags'] });
  }
  if (isCollectionEnabled('research') || isCollectionEnabled('people')) {
    params.push({ slug: ['research', 'authors'] });
  }
  if (isCollectionEnabled('organizations') || isCollectionEnabled('books')) {
    params.push({ slug: ['resources', 'library', 'publishers'] });
    // One page per publishing organisation, under the library.
    const orgDir = path.join(CONTENT_ROOT, collections.organizations.folder);
    if (fs.existsSync(orgDir)) {
      for (const file of fs.readdirSync(orgDir)) {
        if (!file.endsWith('.md') || file.startsWith('_')) continue;
        const slug = file.replace(/\.md$/, '');
        if (publisherOrganizationPath(slug)) params.push({ slug: ['resources', 'library', 'publishers', slug] });
      }
    }
  }

  // /tags + /tags/<slug> - derived from glossary entries flagged tag: true
  if (isCollectionEnabled('tags')) {
    params.push({ slug: ['tags'] });
    for (const e of allTags()) params.push({ slug: ['tags', e.slug] });
  }

  // /topics + /topics/<slug> - derived from glossary entries flagged topic: true
  if (isCollectionEnabled('topics')) {
    params.push({ slug: ['topics'] });
    for (const e of allTopics()) params.push({ slug: ['topics', e.slug] });
  }

  return params;
}

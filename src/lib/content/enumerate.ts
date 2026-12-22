import fs from 'fs';
import path from 'path';
import { isCollectionEnabled } from '@/site.config';
import { collections, getCollection, CollectionName } from './collections';

import { CONTENT_ROOT } from './paths';
import { allGlossaryEntries, allTags, allTopics } from './glossary';
import { publisherOrganizationPath } from './refs';
import { allWorks } from './works';
import { renamedMap, wantedMap } from './wanted';
import { isRendered } from './visibility';
import matter from 'gray-matter';

function listMdSlugs(folder: string): string[] {
  if (!folder) return [];
  const dir = path.join(CONTENT_ROOT, folder);
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter(f => f.endsWith('.md') && !f.startsWith('template-') && !f.startsWith('_') && f !== 'INDEX.md')
    // An unpublished record gets no page.
    .filter(f => isRendered(matter(fs.readFileSync(path.join(dir, f), 'utf8')).data))
    .map(f => f.replace(/\.md$/, ''));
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
  for (const grouping of ['resources', 'research', 'docs']) {
    if (isCollectionEnabled(grouping)) {
      params.push({ slug: [grouping] });
    }
  }
  if (isCollectionEnabled('books') || isCollectionEnabled('papers') ||
      isCollectionEnabled('reports') || isCollectionEnabled('declarations') || isCollectionEnabled('publications') ||
      isCollectionEnabled('standards') || isCollectionEnabled('articles')) {
    params.push({ slug: ['resources', 'library'] });
  }

  // Bare-slug collections - enumerate each via its urlPrefix + folder
  const bareSlugCollections: CollectionName[] = [
    'wiki', 'journal',
    'observations', 'insights', 'hypotheses',
    'books', 'papers', 'reports', 'declarations', 'publications', 'standards', 'articles',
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
    for (const entry of allGlossaryEntries().filter(e => e.rendered)) {
      params.push({ slug: [...prefix, entry.slug] });
    }
  }

  // Wanted records (links to records that do not exist yet) and the old URLs
  // of renamed records.
  for (const url of wantedMap().keys()) params.push({ slug: urlToSlugSegments(url) });
  for (const url of renamedMap().keys()) params.push({ slug: urlToSlugSegments(url) });

  // Works: single files, and reports with a page per version.
  if (isCollectionEnabled('works')) {
    const prefix = urlToSlugSegments(collections.works.urlPrefix);
    params.push({ slug: prefix });
    for (const w of allWorks().filter(w => isRendered(w.frontmatter))) {
      params.push({ slug: [...prefix, w.slug] });
      for (const v of w.versions) params.push({ slug: [...prefix, w.slug, v] });
    }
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
  if (isCollectionEnabled('research') || isCollectionEnabled('works')) {
    params.push({ slug: ['research', 'reports'] });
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

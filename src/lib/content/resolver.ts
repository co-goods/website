import fs from 'fs';
import path from 'path';
import { collections, getCollection, CollectionConfig, CollectionName } from './collections';

import { CONTENT_ROOT } from './paths';
import { glossaryFilePath } from './glossary';
import { publisherOrganizationPath } from './refs';
import { workFile } from './works';
import { renamedMap, wantedMap, Wanted } from './wanted';

export interface ResolvedPage {
  kind: 'page';
  collection: CollectionConfig;
  filepath: string;
  // URL segments after the collection's URL prefix
  innerSegments: string[];
}

export interface ResolvedIndex {
  kind: 'index';
  collection: CollectionConfig;
  innerSegments: string[];
}

// Plain-page standalones (manifesto, root CONTRIBUTING.md). Rendered via the
// PlainPage layout. Not part of any collection.
export interface ResolvedStandalone {
  kind: 'standalone';
  filepath: string;
  url: string;
}

export type Resolved = ResolvedPage | ResolvedIndex | ResolvedStandalone;

// ---------- URL prefix matching ----------

// Match the start of `slug` against any collection's urlPrefix.
// Longest-prefix-first so /resources/library/books wins over /resources, and
// /docs/conventions/naming wins over /docs/conventions.
function matchUrlPrefix(slug: string[]): { collection: CollectionConfig; rest: string[] } | null {
  const fullPath = '/' + slug.join('/');

  const sorted = Object.values(collections).sort(
    (a, b) => b.urlPrefix.length - a.urlPrefix.length,
  );

  for (const cfg of sorted) {
    if (!cfg.urlPrefix) continue;
    if (fullPath === cfg.urlPrefix) {
      return { collection: cfg, rest: [] };
    }
    if (fullPath.startsWith(cfg.urlPrefix + '/')) {
      const remainder = fullPath.slice(cfg.urlPrefix.length + 1);
      return { collection: cfg, rest: remainder.split('/') };
    }
  }
  return null;
}

// ---------- Page resolvers ----------

function resolveBareSlugPage(cfg: CollectionConfig, rest: string[]): ResolvedPage | null {
  if (rest.length !== 1) return null;
  const filepath = path.join(CONTENT_ROOT, cfg.folder, `${rest[0]}.md`);
  if (!fs.existsSync(filepath)) return null;
  return { kind: 'page', collection: cfg, filepath, innerSegments: rest };
}

// Glossary entries live in alphabetical letter-folders
// (resources/glossary/<letter>/<slug>.md) but the URL stays flat
// (/resources/glossary/<slug>) - the letter is computed from the slug.
function resolveGlossaryPage(cfg: CollectionConfig, rest: string[]): ResolvedPage | null {
  if (rest.length !== 1) return null;
  const filepath = glossaryFilePath(rest[0]);
  if (!fs.existsSync(filepath)) return null;
  return { kind: 'page', collection: cfg, filepath, innerSegments: rest };
}

// Works: /resources/works/<slug> serves the single file or the latest version
// of a report; /resources/works/<slug>/<version> a specific version.
function resolveWorksPage(cfg: CollectionConfig, rest: string[]): ResolvedPage | null {
  if (rest.length < 1 || rest.length > 2) return null;
  const [slug, version] = rest;
  const found = workFile(slug, version);
  if (!found) return null;
  return {
    kind: 'page',
    collection: cfg,
    filepath: found.filepath,
    innerSegments: found.version ? [slug, found.version] : [slug],
  };
}

// Plain-page standalones: none at present. (The manifesto is a work at
// /resources/works/manifesto, with /manifesto redirecting to it; the repo
// CONTRIBUTING.md is GitHub-only.) Kept as the hook for one-off files.
function resolveStandalone(_slug: string[]): ResolvedStandalone | null {
  return null;
}

// Composed pages live in the website repo (not the content submodule), under
// `site-pages/`. The URL path maps to the file path, at any depth
// (site-pages/community/events.md → /community/events). `home` is excluded -
// site-pages/home.md is served at / by app/page.tsx, not /home. Runs as a fallback
// after prefixed collections so /journal, /people, /tags, etc. keep priority;
// only unclaimed segments fall through to site-pages/.
const PAGES_ROOT = path.join(process.cwd(), 'site-pages');

function resolvePagesPage(slug: string[]): ResolvedPage | null {
  if (!slug.length) return null;
  if (slug.length === 1 && slug[0] === 'home') return null;
  // Reject dotfiles and any traversal so the URL can't escape site-pages/.
  if (slug.some(s => !s || s.startsWith('.') || s.includes('/') || s.includes('\\'))) {
    return null;
  }
  const collection = getCollection('pages')!;
  const filepath = path.join(PAGES_ROOT, ...slug) + '.md';
  if (!fs.existsSync(filepath)) return null;
  return { kind: 'page', collection, filepath, innerSegments: [] };
}

function resolvePage(slug: string[]): ResolvedPage | null {
  if (!slug.length) return null;

  const matched = matchUrlPrefix(slug);
  if (!matched) return null;
  const { collection, rest } = matched;

  if (rest.length === 0) return null; // index, not a page

  switch (collection.resolver) {
    case 'works':
      return resolveWorksPage(collection, rest);
    case 'glossary-lettered':
      return resolveGlossaryPage(collection, rest);
    case 'pages-transparent':
      return null;
    case 'bare-slug':
    default:
      return resolveBareSlugPage(collection, rest);
  }
}

// ---------- Index resolvers ----------

function resolveIndex(slug: string[]): ResolvedIndex | null {
  const matched = matchUrlPrefix(slug);
  if (!matched) return null;
  const { collection, rest } = matched;

  if (rest.length === 0) {
    const folderToCheck = collection.folder || '';
    const dir = folderToCheck ? path.join(CONTENT_ROOT, folderToCheck) : CONTENT_ROOT;
    if (folderToCheck && !fs.existsSync(dir)) return null;
    return { kind: 'index', collection, innerSegments: [] };
  }

  return null;
}

// ---------- Umbrella + derived resolvers ----------

export interface ResolvedUmbrella {
  kind: 'umbrella';
  name: 'resources' | 'research' | 'docs' | 'library';
}

function resolveUmbrella(slug: string[]): ResolvedUmbrella | null {
  if (slug.length === 1) {
    if (slug[0] === 'resources') return { kind: 'umbrella', name: 'resources' };
    if (slug[0] === 'research') return { kind: 'umbrella', name: 'research' };
    if (slug[0] === 'docs') return { kind: 'umbrella', name: 'docs' };
  }
  if (slug.length === 2 && slug[0] === 'resources' && slug[1] === 'library') {
    return { kind: 'umbrella', name: 'library' };
  }
  return null;
}

export interface ResolvedDerived {
  kind: 'derived';
  view: 'research-sources' | 'research-tags' | 'research-authors' | 'research-reports' | 'library-publishers' | 'library-publisher'
    | 'tags-index' | 'tag' | 'topics-index' | 'topic';
  slug?: string;
}

function resolveDerived(slug: string[]): ResolvedDerived | null {
  // Tags and topics are glossary roles rendered as derived listings/hubs.
  if (slug.length === 1 && slug[0] === 'tags') return { kind: 'derived', view: 'tags-index' };
  if (slug.length === 2 && slug[0] === 'tags') return { kind: 'derived', view: 'tag', slug: slug[1] };
  if (slug.length === 1 && slug[0] === 'topics') return { kind: 'derived', view: 'topics-index' };
  if (slug.length === 2 && slug[0] === 'topics') return { kind: 'derived', view: 'topic', slug: slug[1] };

  if (slug.length === 2 && slug[0] === 'research' && slug[1] === 'sources') {
    return { kind: 'derived', view: 'research-sources' };
  }
  if (slug.length === 2 && slug[0] === 'research' && slug[1] === 'tags') {
    return { kind: 'derived', view: 'research-tags' };
  }
  if (slug.length === 3 && slug[0] === 'research' && slug[1] === 'tags') {
    return { kind: 'derived', view: 'research-tags', slug: slug[2] };
  }
  if (slug.length === 2 && slug[0] === 'research' && slug[1] === 'authors') {
    return { kind: 'derived', view: 'research-authors' };
  }
  // Reports live under Works; Research lists them too.
  if (slug.length === 2 && slug[0] === 'research' && slug[1] === 'reports') {
    return { kind: 'derived', view: 'research-reports' };
  }
  // Publishers are organisations with the `publisher` role; the library lists
  // them here and each links to its organisation page.
  if (slug.length === 3 && slug[0] === 'resources' && slug[1] === 'library' && slug[2] === 'publishers') {
    return { kind: 'derived', view: 'library-publishers' };
  }
  if (slug.length === 4 && slug[0] === 'resources' && slug[1] === 'library' && slug[2] === 'publishers') {
    return publisherOrganizationPath(slug[3])
      ? { kind: 'derived', view: 'library-publisher', slug: slug[3] }
      : null;
  }
  return null;
}

// ---------- Public entrypoint ----------

// A link target that does not exist yet, in a collection that grows by request.
export interface ResolvedWanted {
  kind: 'wanted';
  wanted: Wanted;
}

// The old URL of a renamed record.
export interface ResolvedRedirect {
  kind: 'redirect';
  to: string;
}

export type ResolveResult = Resolved | ResolvedUmbrella | ResolvedDerived | ResolvedWanted | ResolvedRedirect;

export function resolveUrl(slug: string[]): ResolveResult | null {
  // Plain-page standalones first (none at present).
  const standalone = resolveStandalone(slug);
  if (standalone) return standalone;

  const umbrella = resolveUmbrella(slug);
  if (umbrella) return umbrella;

  const derived = resolveDerived(slug);
  if (derived) return derived;

  const page = resolvePage(slug);
  if (page) return page;

  const index = resolveIndex(slug);
  if (index) return index;

  // Fallback: unclaimed single segments map to site-pages/<slug>.md (website repo).
  const sitePage = resolvePagesPage(slug);
  if (sitePage) return sitePage;

  // Nothing at this URL: a renamed record's old URL, or a wanted record.
  const url = '/' + slug.join('/');
  const to = renamedMap().get(url);
  if (to) return { kind: 'redirect', to };
  const wanted = wantedMap().get(url);
  if (wanted) return { kind: 'wanted', wanted };
  return null;
}

// Convenience: build a URL for a collection slug at the right prefix.
export function buildUrl(collection: CollectionName, slug: string): string {
  const cfg = collections[collection];
  return `${cfg.urlPrefix}/${slug}`;
}

import fs from 'fs';
import path from 'path';
import { readFrontmatter } from './reader.mjs';
import { CollectionName, collections, getCollection } from './collections';

import { CONTENT_ROOT } from './paths';
import { workFile } from './works';

export interface ResolvedRef {
  url: string;
  label: string;
  exists: boolean;
}

function readTitle(filepath: string, fallback: string): string {
  try {
    const data = readFrontmatter(filepath);
    if (typeof data.title === 'string' && data.title.trim()) return data.title.trim();
  } catch {
    // fall through
  }
  return fallback;
}

// Library is no longer a single collection - `sources:` and friends reference
// a slug that may live in books, papers, reports, declarations, articles,
// standards or publications. This virtual lookup walks the sub-collections in
// order and returns the first hit; failing that, one of our own works, which
// can be cited as a source too.
const LIBRARY_SUB_COLLECTIONS = ['books', 'papers', 'reports', 'declarations', 'articles', 'standards', 'publications'] as const;

// Where a source that exists nowhere is "wanted": a library entry whose type is
// not known yet (see wanted.ts).
export const LIBRARY_WANTED_PREFIX = '/resources/library';

function resolveLibraryRef(slug: string): ResolvedRef {
  for (const sub of LIBRARY_SUB_COLLECTIONS) {
    const cfg = getCollection(sub);
    if (!cfg) continue;
    const filepath = path.join(CONTENT_ROOT, cfg.folder, `${slug}.md`);
    if (fs.existsSync(filepath)) {
      return {
        url: `${cfg.urlPrefix}/${slug}`,
        label: readTitle(filepath, slug),
        exists: true,
      };
    }
  }
  const work = workFile(slug);
  if (work) return { url: `${collections.works.urlPrefix}/${slug}`, label: readTitle(work.filepath, slug), exists: true };
  // Found nowhere: the link leads to the wanted page for this library entry.
  return { url: `${LIBRARY_WANTED_PREFIX}/${slug}`, label: slug, exists: false };
}

// A `publisher:` slug names an organisation first, then a person (a person can
// publish too).
const PUBLISHER_COLLECTIONS = ['organizations', 'people'] as const;

// Where a publisher is shown in the library: an organisation with the
// `publisher` role has a page at this prefix (the same record as its
// organisation page, which stays canonical).
export const LIBRARY_PUBLISHERS_PREFIX = '/resources/library/publishers';

export function publisherOrganizationPath(slug: string): string | null {
  const cfg = getCollection('organizations');
  if (!cfg) return null;
  const filepath = path.join(CONTENT_ROOT, cfg.folder, `${slug}.md`);
  if (!fs.existsSync(filepath)) return null;
  // An organisation is a publisher when a library work names it as one. An
  // entry in the earlier shape may also say so itself.
  const data = readFrontmatter(filepath);
  const stated = Array.isArray(data.roles) && data.roles.includes('publisher');
  return stated || libraryWorksByPublisher(slug).length > 0 ? filepath : null;
}

export function resolvePublisherRef(slug: string): ResolvedRef {
  for (const name of PUBLISHER_COLLECTIONS) {
    const ref = resolveRef(name, slug);
    if (!ref.exists) continue;
    // A publishing organisation links to its page under the library.
    if (name === 'organizations' && publisherOrganizationPath(slug)) {
      return { ...ref, url: `${LIBRARY_PUBLISHERS_PREFIX}/${slug}` };
    }
    return ref;
  }
  return { url: `${LIBRARY_PUBLISHERS_PREFIX}/${slug}`, label: slug, exists: false };
}

// An `authors:` slug on a library item names a person first, then an
// organisation: a work can credit an organisation as its author. (A slug must
// not exist in both folders; the content check enforces it.)
const AUTHOR_COLLECTIONS = ['people', 'organizations'] as const;

export function resolveAuthorRef(slug: string): ResolvedRef {
  for (const name of AUTHOR_COLLECTIONS) {
    const ref = resolveRef(name, slug);
    if (ref.exists) return ref;
  }
  return resolveRef('people', slug);
}

// The library works (books, papers, reports, articles, standards) that point
// at a slug, for the lists on an organisation or person page.
const LIBRARY_WORK_COLLECTIONS = ['books', 'papers', 'reports', 'declarations', 'articles', 'standards'] as const;

// Works whose `publisher:` is this slug.
export function libraryWorksByPublisher(slug: string): ResolvedRef[] {
  return libraryWorksWhere(data => data.publisher === slug);
}

// Works that credit this slug in `authors:`.
export function libraryWorksByAuthor(slug: string): ResolvedRef[] {
  return libraryWorksWhere(data => Array.isArray(data.authors) && data.authors.includes(slug));
}

// Every library work that points at this slug, with the part the slug plays in
// it. One list for a person's or an organisation's page, so a work the same
// organisation wrote and published appears once, with both roles.
export type LibraryRole = 'author' | 'publisher';
export interface LibraryWork extends ResolvedRef { roles: LibraryRole[] }

export function libraryWorksFor(slug: string): LibraryWork[] {
  const byUrl = new Map<string, LibraryWork>();
  const add = (refs: ResolvedRef[], role: LibraryRole) => {
    for (const ref of refs) {
      const work = byUrl.get(ref.url) ?? { ...ref, roles: [] };
      work.roles.push(role);
      byUrl.set(ref.url, work);
    }
  };
  add(libraryWorksByAuthor(slug), 'author');
  add(libraryWorksByPublisher(slug), 'publisher');
  return [...byUrl.values()].sort((a, b) => a.label.localeCompare(b.label));
}

// The parts a person or an organisation plays in the library, found from the
// works that name them. Nothing is kept on their own entry.
export function libraryRolesOf(slug: string): LibraryRole[] {
  const roles: LibraryRole[] = [];
  if (libraryWorksByAuthor(slug).length > 0) roles.push('author');
  if (libraryWorksByPublisher(slug).length > 0) roles.push('publisher');
  return roles;
}

function libraryWorksWhere(match: (data: Record<string, unknown>) => boolean): ResolvedRef[] {
  const out: ResolvedRef[] = [];
  for (const name of LIBRARY_WORK_COLLECTIONS) {
    const cfg = getCollection(name);
    if (!cfg) continue;
    const dir = path.join(CONTENT_ROOT, cfg.folder);
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.md') || file.startsWith('_') || file.startsWith('template-') || file === 'INDEX.md') continue;
      const filepath = path.join(dir, file);
      const data = readFrontmatter(filepath);
      if (!match(data)) continue;
      const workSlug = file.replace(/\.md$/, '');
      out.push({ url: `${cfg.urlPrefix}/${workSlug}`, label: readTitle(filepath, workSlug), exists: true });
    }
  }
  return out.sort((a, b) => a.label.localeCompare(b.label));
}

// Resolve a bare slug inside a known collection. URL is built from the
// collection's urlPrefix so it adapts to URL grouping changes automatically.
// The string 'library' is a virtual lookup across the bibliographic
// sub-collections (books, papers, reports, declarations, articles, standards,
// publications) and then our own works.
export function resolveRef(collection: CollectionName | 'library', slug: string): ResolvedRef {
  if (collection === 'library') return resolveLibraryRef(slug);

  const cfg = getCollection(collection);
  if (!cfg) return { url: `/${collection}/${slug}`, label: slug, exists: false };

  let filepath: string | null = null;
  const url = `${cfg.urlPrefix}/${slug}`;

  switch (collection) {
    case 'works': {
      filepath = workFile(slug)?.filepath ?? null;
      break;
    }
    default:
      filepath = path.join(CONTENT_ROOT, cfg.folder, `${slug}.md`);
  }

  const exists = !!(filepath && fs.existsSync(filepath));
  const label = exists ? readTitle(filepath!, slug) : slug;
  return { url, label, exists };
}

// Resolve a qualified-path wikilink reference. The wikilink path mirrors
// the folder layout in the content repo - e.g.
// `[[research/insights/foo]]` → file at `content/research/insights/foo.md`,
// URL `/research/insights/foo`. Top-level collections (people, journal,
// tags, organizations) keep their single-segment prefix.
// Bare (no slash) refs default to the topic-aggregation page.
export function resolveQualifiedRef(qualified: string): ResolvedRef {
  if (!qualified.includes('/')) {
    return { url: `/topics/${qualified}`, label: qualified, exists: false };
  }

  // Find the collection by longest-matching folder path. Most collections
  // are 2-segment (research/insights, resources/wiki); top-level collections
  // are 1-segment (people, journal, tags).
  const cfg = findCollectionByQualified(qualified);
  if (!cfg) {
    return { url: `/${qualified}`, label: qualified.split('/').pop() || qualified, exists: false };
  }

  // Compute slug = everything after the collection's folder path.
  const remainder = qualified.slice(cfg.folder.length).replace(/^\//, '');
  return resolveRef(cfg.name, remainder);
}

function findCollectionByQualified(qualified: string) {
  const sorted = Object.values(collections)
    .filter(c => c.folder)
    .sort((a, b) => b.folder.length - a.folder.length);
  for (const cfg of sorted) {
    if (qualified === cfg.folder) return cfg;
    if (qualified.startsWith(cfg.folder + '/')) return cfg;
  }
  return null;
}

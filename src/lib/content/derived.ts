import fs from 'fs';
import path from 'path';
import { readFrontmatter } from './reader.mjs';
import { collections } from './collections';
import { CONTENT_ROOT } from './paths';
import { contributorsOf, stringList } from './fields';
import { renderedSources } from './wanted';

// What the site works out from the links between entries, so that it is
// written once, on the entry that makes the link.

const LIBRARY_PREFIX = '/resources/library/';

function titleOf(fm: Record<string, unknown>, url: string): string {
  return typeof fm.title === 'string' && fm.title.trim() ? fm.title.trim() : url.split('/').pop() || url;
}

function read(filepath: string): Record<string, unknown> | null {
  try {
    return readFrontmatter(filepath);
  } catch {
    return null;
  }
}

// ---- cited ----

// A library entry is cited when one of our entries names it in `sources:`.
let citedCache: Set<string> | null = null;

export function citedLibrarySlugs(): Set<string> {
  if (citedCache) return citedCache;
  const cited = new Set<string>();
  for (const { filepath } of renderedSources()) {
    const fm = read(filepath);
    if (!fm) continue;
    for (const source of stringList(fm.sources)) cited.add(source.split('/').pop()!);
  }
  citedCache = cited;
  return cited;
}

// ---- contributions ----

export interface Contribution {
  url: string;
  title: string;
  roles: string[];
}

// The entries a person (or an organisation) has worked on, with the part they
// played: editor, a contributor's roles, or author of one of our own pieces.
// Authors of library works are not counted here; those are in the library list.
export function contributionsOf(slug: string): Contribution[] {
  const out: Contribution[] = [];
  for (const { url, filepath } of renderedSources()) {
    const fm = read(filepath);
    if (!fm) continue;
    const roles: string[] = [];
    if (!url.startsWith(LIBRARY_PREFIX) && stringList(fm.authors).includes(slug)) roles.push('author');
    if (fm.editor === slug) roles.push('editor');
    for (const c of contributorsOf(fm)) {
      if (c.slug !== slug) continue;
      for (const role of c.roles.length ? c.roles : ['contributor']) if (!roles.includes(role)) roles.push(role);
    }
    if (roles.length) out.push({ url, title: titleOf(fm, url), roles });
  }
  return out.sort((a, b) => a.title.localeCompare(b.title));
}

// ---- people of an organisation ----

// The people whose `affiliations:` name this organisation.
export function peopleAffiliatedWith(organisation: string): string[] {
  const dir = path.join(CONTENT_ROOT, collections.people.folder);
  if (!fs.existsSync(dir)) return [];
  const out: string[] = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.md') || file.startsWith('_')) continue;
    const fm = read(path.join(dir, file));
    if (!fm || !Array.isArray(fm.affiliations)) continue;
    const named = fm.affiliations.some(a => a && typeof a === 'object' && (a as Record<string, unknown>).organization === organisation);
    if (named) out.push(file.replace(/\.md$/, ''));
  }
  return out.sort();
}

import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { collections, CollectionName } from './collections';
import { allGlossaryEntries, getGlossaryEntry } from './glossary';
import { LIBRARY_WANTED_PREFIX, resolveQualifiedRef, resolveRef } from './refs';
import { CONTENT_ROOT } from './paths';
import { allWorks } from './works';
import { isRendered } from './visibility';
import { maskCode } from '../codeRegions';

// "Wanted" pages: a link to a record that does not exist yet, in a collection
// that grows by request, gets a page at the URL the record will have. It says
// what is missing, which records link to it, and how to request it on Discord.
// Links into other collections (journal, research, docs) are plain 404s.
// A `sources:` slug that exists nowhere is wanted too: it names a library entry
// whose type is not known yet, so its page sits directly under the library.

export interface WantedLink { url: string; title: string }

export type WantedCollection = CollectionName | 'library';

export interface Wanted {
  url: string;
  slug: string;
  collection: WantedCollection;
  linkedFrom: WantedLink[];
}

// Wording and Discord channel per collection.
export const WANTED_COPY: Partial<Record<WantedCollection, { noun: string; channel: string; note?: string }>> = {
  glossary:      { noun: 'glossary entry', channel: 'glossary' },
  wiki:          { noun: 'wiki article', channel: 'wiki', note: 'A wiki article needs a glossary entry on the same term first.' },
  books:         { noun: 'library entry (book)', channel: 'library' },
  papers:        { noun: 'library entry (paper)', channel: 'library' },
  reports:       { noun: 'library entry (report)', channel: 'library' },
  declarations:  { noun: 'library entry (declaration)', channel: 'library' },
  articles:      { noun: 'library entry (article)', channel: 'library' },
  standards:     { noun: 'library entry (standard)', channel: 'library' },
  publications:  { noun: 'library entry (publication)', channel: 'library' },
  people:        { noun: 'person', channel: 'general' },
  organizations: { noun: 'organisation', channel: 'library' },
  library:       { noun: 'library entry', channel: 'library', note: 'It is named as a source. A source can be a library entry or one of our own works.' },
};

const wikilink = /\[\[([^\]]+)\]\]/g;

let cache: Map<string, Wanted> | null = null;

// Every rendered record in the content repo, with its URL (unpublished records
// never count as linking).
function renderedSources(): { url: string; filepath: string }[] {
  const out: { url: string; filepath: string }[] = [];
  for (const cfg of Object.values(collections)) {
    if (!cfg.folder || cfg.name === 'pages' || cfg.resolver !== 'bare-slug') continue;
    const dir = path.join(CONTENT_ROOT, cfg.folder);
    if (!fs.existsSync(dir)) continue;
    for (const f of fs.readdirSync(dir)) {
      if (!f.endsWith('.md') || f.startsWith('_') || f.startsWith('template-') || f === 'INDEX.md') continue;
      out.push({ url: `${cfg.urlPrefix}/${f.replace(/\.md$/, '')}`, filepath: path.join(dir, f) });
    }
  }
  for (const e of allGlossaryEntries()) out.push({ url: `${collections.glossary.urlPrefix}/${e.slug}`, filepath: e.filepath });
  for (const w of allWorks()) out.push({ url: `${collections.works.urlPrefix}/${w.slug}`, filepath: w.filepath });
  return out.filter(s => {
    try {
      return isRendered(matter(fs.readFileSync(s.filepath, 'utf8')).data);
    } catch {
      return false;
    }
  });
}

export function wantedMap(): Map<string, Wanted> {
  if (cache) return cache;
  const sources = renderedSources();
  const out = new Map<string, Wanted>();
  const add = (url: string, slug: string, collection: WantedCollection, from: WantedLink) => {
    if (!WANTED_COPY[collection]) return;
    const w = out.get(url) ?? { url, slug, collection, linkedFrom: [] };
    if (!w.linkedFrom.some(l => l.url === from.url)) w.linkedFrom.push(from);
    out.set(url, w);
  };

  for (const { url, filepath } of sources) {
    let data: Record<string, unknown>, content: string;
    try {
      ({ data, content } = matter(fs.readFileSync(filepath, 'utf8')));
    } catch {
      continue;
    }
    const from: WantedLink = {
      url,
      title: String(data.title || data.name || url.split('/').pop()),
    };
    const body = maskCode(content, () => '');
    let m: RegExpExecArray | null;
    while ((m = wikilink.exec(body))) {
      const target = m[1].split('|')[0].trim().replace(/#.*$/, '');
      if (target.startsWith('license:')) continue;
      if (!target.includes('/')) {
        if (!getGlossaryEntry(target)) {
          add(`${collections.glossary.urlPrefix}/${target}`, target, 'glossary', from);
        }
        continue;
      }
      const ref = resolveQualifiedRef(target);
      if (ref.exists) continue;
      const collection = (Object.values(collections) as { name: CollectionName; folder: string }[])
        .filter(c => c.folder && target.startsWith(c.folder + '/'))
        .sort((a, b) => b.folder.length - a.folder.length)[0];
      if (collection) add(ref.url, target.split('/').pop()!, collection.name, from);
    }
  }
  // A source named in `sources:` that is neither in the library nor one of our works.
  for (const { url, filepath } of sources) {
    let data: Record<string, unknown>;
    try {
      data = matter(fs.readFileSync(filepath, 'utf8')).data;
    } catch {
      continue;
    }
    const from: WantedLink = { url, title: String(data.title || data.name || url.split('/').pop()) };
    for (const s of Array.isArray(data.sources) ? data.sources : []) {
      if (typeof s !== 'string' || !/^[a-z0-9-]+$/.test(s.trim())) continue;
      const slug = s.trim();
      if (!resolveRef('library', slug).exists) add(`${LIBRARY_WANTED_PREFIX}/${slug}`, slug, 'library', from);
    }
  }
  for (const w of out.values()) w.linkedFrom.sort((a, b) => a.title.localeCompare(b.title));
  cache = out;
  return out;
}

export function humanizeSlug(slug: string): string {
  const s = slug.replace(/-/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- Renamed records ----------

// A renamed record lists its old slugs in `redirect_from:`; the old URL (the
// same collection, the old slug) redirects permanently to the new one.
let redirectCache: Map<string, string> | null = null;

export function renamedMap(): Map<string, string> {
  if (redirectCache) return redirectCache;
  const out = new Map<string, string>();
  for (const { url, filepath } of renderedSources()) {
    let data: Record<string, unknown>;
    try {
      data = matter(fs.readFileSync(filepath, 'utf8')).data;
    } catch {
      continue;
    }
    const old = Array.isArray(data.redirect_from) ? data.redirect_from : [];
    const prefix = url.slice(0, url.lastIndexOf('/'));
    for (const o of old) {
      if (typeof o !== 'string' || !/^[a-z0-9-]+$/.test(o.trim())) continue;
      const from = `${prefix}/${o.trim()}`;
      if (from !== url) out.set(from, url);
    }
  }
  redirectCache = out;
  return out;
}

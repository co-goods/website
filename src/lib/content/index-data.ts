import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { collections, getCollection, CollectionName } from './collections';

import { CONTENT_ROOT } from './paths';
import { allGlossaryEntries, getGlossaryEntry } from './glossary';
import { resolvePublisherRef, LIBRARY_PUBLISHERS_PREFIX } from './refs';
import { allWorks, isReport, libraryTypeOf, LibraryType, WORK_KIND_LABELS } from './works';
import { isListed } from './visibility';
import { hasRole } from './roles';

export interface IndexItem {
  url: string;
  title: string;
  summary?: string;
  slug: string;
  // Bibliographic flags, carried through for client-side filtering of the
  // library reading list. Presentation-agnostic frontmatter.
  isFeatured?: boolean;
  isCited?: boolean;
  // Human label for the source collection ("Book", "Paper"), set when items
  // from several collections are merged into one list.
  typeLabel?: string;
  // One of our own works, listed beside other people's (the library).
  ours?: boolean;
  // Bibliographic display fields for the library reading list. Slugs are
  // resolved to display names at build time; absent fields are omitted.
  authors?: string[];
  venue?: string;
  published?: string;
}

export interface IndexData {
  title: string;
  description?: string;
  items: IndexItem[];
  // Optional anchor link under the description (e.g. a concept hub linking to
  // its canonical glossary entry).
  anchor?: { label: string; url: string };
}

function readMeta(filepath: string): {
  title: string;
  summary?: string;
  frontmatter: Record<string, unknown>;
} {
  const raw = fs.readFileSync(filepath, 'utf8');
  const { data, content } = matter(raw);

  let title: string;
  if (typeof data.title === 'string' && data.title.trim()) {
    title = data.title.trim();
  } else if (typeof data.name === 'string' && data.name.trim()) {
    title = data.name.trim();
  } else {
    const h1 = content.split('\n').find(l => l.startsWith('# '));
    title = h1 ? h1.replace(/^#\s+/, '').trim() : path.basename(filepath, '.md');
  }

  const summary =
    (typeof data.summary === 'string' && data.summary) ||
    (typeof data.description === 'string' && data.description) ||
    undefined;

  return { title, summary, frontmatter: data };
}

function listFolderAsIndex(
  folder: string,
  urlPrefix: string,
  title: string,
  description?: string,
  filter?: (frontmatter: Record<string, unknown>) => boolean,
): IndexData {
  const dir = path.join(CONTENT_ROOT, folder);
  if (!fs.existsSync(dir)) return { title, description, items: [] };

  const items: IndexItem[] = [];
  for (const file of fs.readdirSync(dir)) {
    if (!file.endsWith('.md') || file.startsWith('template-') || file.startsWith('_')) continue;
    if (file === 'INDEX.md') continue;
    const slug = file.replace(/\.md$/, '');
    const filepath = path.join(dir, file);
    const meta = readMeta(filepath);
    if (!isListed(meta.frontmatter)) continue;
    if (filter && !filter(meta.frontmatter)) continue;
    items.push({
      url: `${urlPrefix}/${slug}`,
      slug,
      title: meta.title,
      summary: meta.summary,
      isFeatured: meta.frontmatter['is-featured'] === true,
      isCited: meta.frontmatter['is-cited'] === true,
    });
  }

  items.sort((a, b) => a.title.localeCompare(b.title));
  return { title, description, items };
}

function urlPrefixOf(name: CollectionName): string {
  return collections[name].urlPrefix;
}

function folderOf(name: CollectionName): string {
  return collections[name].folder;
}

export function getCollectionIndex(name: string, subPath: string[]): IndexData {
  switch (name) {
    case 'wiki':
      return listFolderAsIndex(folderOf('wiki'), urlPrefixOf('wiki'), 'Wiki', 'Neutral, encyclopedic articles.');
    case 'journal':
      return getJournalIndex();
    case 'works':
      return getWorksIndex();
    case 'insights':
      return listFolderAsIndex(folderOf('insights'), urlPrefixOf('insights'), 'Insights', 'Atomic research findings.');
    case 'observations':
      return listFolderAsIndex(folderOf('observations'), urlPrefixOf('observations'), 'Observations', 'External signals from the world.');
    case 'hypotheses':
      return listFolderAsIndex(folderOf('hypotheses'), urlPrefixOf('hypotheses'), 'Hypotheses', 'Testable predictions.');
    case 'glossary': {
      // Glossary lives in letter-folders; read it through the index, not a flat dir.
      const items: IndexItem[] = allGlossaryEntries().filter(e => e.listed).map(e => ({
        url: `${urlPrefixOf('glossary')}/${e.slug}`,
        slug: e.slug,
        title: e.title,
        summary: e.definition,
        typeLabel: e.type ? e.type[0].toUpperCase() + e.type.slice(1) : undefined,
      }));
      return { title: 'Glossary', description: 'Term definitions - the canonical anchor for every concept.', items };
    }
    case 'people':
      // Hide cited-author / external-author profiles from the People index.
      return listFolderAsIndex(
        folderOf('people'),
        urlPrefixOf('people'),
        'People',
        'Profiles of people involved in Co-Goods.',
        // People who work on Co-Goods; authors of library works are listed
        // under Research → Authors.
        fm => hasRole(fm, 'team-member'),
      );
    case 'organizations':
      return listFolderAsIndex(folderOf('organizations'), urlPrefixOf('organizations'), 'Organizations', 'Organisations involved with Co-Goods.');
    case 'tags':
      return listFolderAsIndex(folderOf('tags'), urlPrefixOf('tags'), 'Tags', 'Operational labels.');
    case 'books':
      return listFolderAsIndex(folderOf('books'), urlPrefixOf('books'), 'Books');
    case 'papers':
      return listFolderAsIndex(folderOf('papers'), urlPrefixOf('papers'), 'Papers');
    case 'reports':
      return libraryTypeIndex('reports', 'Reports', 'Reports, white papers, working papers and guidelines issued by organisations.');
    case 'declarations':
      return libraryTypeIndex('declarations', 'Declarations', 'Texts that declare a position: manifestos, declarations, charters and open letters.');
    case 'publications':
      return listFolderAsIndex(folderOf('publications'), urlPrefixOf('publications'), 'Publications');
    case 'standards':
      return listFolderAsIndex(folderOf('standards'), urlPrefixOf('standards'), 'Standards');
    case 'articles':
      return listFolderAsIndex(folderOf('articles'), urlPrefixOf('articles'), 'Articles');
    case 'topics':
      return { title: 'Topics', description: 'Cross-collection topic pages.', items: [] };
    default: {
      // Generic fallback: any bare-slug collection with a non-empty folder
      // gets a simple listing. Covers the docs collections (conventions,
      // schemas, contributing) and any future collection registered without
      // a dedicated case here.
      const cfg = getCollection(name);
      if (cfg && cfg.folder && cfg.resolver === 'bare-slug') {
        return listFolderAsIndex(cfg.folder, cfg.urlPrefix, name);
      }
      return { title: name, items: [] };
    }
  }
}

// ---------- Journal and works ----------

const JOURNAL_KIND_LABELS: Record<string, string> = { essay: 'Essay', post: 'Post', note: 'Note' };

// /journal - newest first by publishedAt (falling back to created).
export function getJournalIndex(): IndexData {
  const dir = path.join(CONTENT_ROOT, folderOf('journal'));
  const items: { item: IndexItem; date: string }[] = [];
  if (fs.existsSync(dir)) {
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.md') || file.startsWith('_') || file === 'INDEX.md') continue;
      const slug = file.replace(/\.md$/, '');
      const meta = readMeta(path.join(dir, file));
      const fm = meta.frontmatter;
      if (!isListed(fm)) continue;
      const date = String(fm.publishedAt ?? fm.created ?? '').slice(0, 10);
      items.push({
        date,
        item: {
          url: `${urlPrefixOf('journal')}/${slug}`,
          slug,
          title: meta.title,
          summary: meta.summary,
          typeLabel: typeof fm.kind === 'string' ? JOURNAL_KIND_LABELS[fm.kind] ?? fm.kind : undefined,
          published: date || undefined,
        },
      });
    }
  }
  items.sort((a, b) => b.date.localeCompare(a.date) || a.item.title.localeCompare(b.item.title));
  return { title: 'Journal', description: 'Essays, posts and notes: our own voice.', items: items.map(i => i.item) };
}

function worksAsItems(filter: (fm: Record<string, unknown>) => boolean): IndexItem[] {
  return allWorks()
    .filter(w => isListed(w.frontmatter) && filter(w.frontmatter))
    .map(w => {
      const fm = w.frontmatter;
      return {
        url: `${urlPrefixOf('works')}/${w.slug}`,
        slug: w.slug,
        title: typeof fm.title === 'string' && fm.title ? fm.title : w.slug,
        summary: typeof fm.summary === 'string' ? fm.summary : undefined,
        typeLabel: typeof fm.kind === 'string' ? WORK_KIND_LABELS[fm.kind] ?? fm.kind : undefined,
      };
    })
    .sort((a, b) => a.title.localeCompare(b.title));
}

// Our own works as they appear in the library: under the type each would have
// there, marked as ours, linking to their one home under Works.
const LIBRARY_TYPE_LABELS: Record<LibraryType, string> = { reports: 'Report', declarations: 'Declaration' };

function worksInLibrary(type?: LibraryType): IndexItem[] {
  const items: IndexItem[] = [];
  for (const w of allWorks()) {
    const fm = w.frontmatter;
    const t = libraryTypeOf(fm);
    if (!t || !isListed(fm) || (type && t !== type)) continue;
    const year = String(fm.publishedAt ?? fm.created ?? '').slice(0, 4);
    items.push({
      url: `${urlPrefixOf('works')}/${w.slug}`,
      slug: w.slug,
      title: typeof fm.title === 'string' && fm.title ? fm.title : w.slug,
      summary: typeof fm.summary === 'string' ? fm.summary : undefined,
      typeLabel: LIBRARY_TYPE_LABELS[t],
      ours: true,
      published: /^\d{4}$/.test(year) ? year : undefined,
    });
  }
  return items;
}

// A library type's own listing: its records, and our works of that type. Every
// row on the page is of that type, so no row carries the type label; ours keep
// the mark that says they are ours.
function libraryTypeIndex(name: LibraryType, title: string, description: string): IndexData {
  const index = listFolderAsIndex(folderOf(name), urlPrefixOf(name), title, description);
  const ours = worksInLibrary(name).map(w => ({ ...w, typeLabel: undefined }));
  return { ...index, items: [...index.items, ...ours].sort((a, b) => a.title.localeCompare(b.title)) };
}

// /resources/works - the manifesto and the reports.
export function getWorksIndex(): IndexData {
  return { title: 'Works', description: 'Our own heavy pieces: the manifesto and the reports.', items: worksAsItems(() => true) };
}

// /research/reports - the reports among the works, shown under Research too.
// Each links to its one home under Works.
export function getResearchReportsIndex(): IndexData {
  return {
    title: 'Reports',
    description: 'Reports that test our hypotheses. Each lives under Works.',
    items: worksAsItems(isReport),
  };
}

// ---------- Derived views ----------

// /research/authors - people with the `author` role (their works are in the
// library), and organisations with it: a work can credit an organisation as its
// author. /people lists team members.
export function getResearchAuthorsIndex(): IndexData {
  const description = 'Cited and external authors referenced in Co-Goods research.';
  const isAuthor = (fm: Record<string, unknown>) => hasRole(fm, 'author');
  const people = listFolderAsIndex(folderOf('people'), urlPrefixOf('people'), 'Authors', description, isAuthor);
  const organisations = listFolderAsIndex(folderOf('organizations'), urlPrefixOf('organizations'), 'Authors', description, isAuthor);
  return {
    ...people,
    items: [...people.items, ...organisations.items].sort((a, b) => a.title.localeCompare(b.title)),
  };
}

// /resources/library/publishers - organisations with the `publisher` role
// (the library's publishers folder was folded into organisations)
export function getLibraryPublishersIndex(): IndexData {
  return listFolderAsIndex(
    folderOf('organizations'),
    LIBRARY_PUBLISHERS_PREFIX,
    'Publishers',
    'Organisations that publish works in the library.',
    fm => Array.isArray(fm.roles) && fm.roles.includes('publisher'),
  );
}

// /research/sources - library entries (books + papers) flagged is-cited: true
export function getResearchSourcesIndex(): IndexData {
  const cited = (fm: Record<string, unknown>) => fm['is-cited'] === true;
  const books = listFolderAsIndex(folderOf('books'), urlPrefixOf('books'), '', '', cited);
  const papers = listFolderAsIndex(folderOf('papers'), urlPrefixOf('papers'), '', '', cited);
  const reports = listFolderAsIndex(folderOf('reports'), urlPrefixOf('reports'), '', '', cited);
  return {
    title: 'Sources',
    description: 'Cited sources used in Co-Goods research.',
    items: [...books.items, ...papers.items, ...reports.items],
  };
}

// /resources/library - the combined reading list shown beneath the umbrella
// cards. All entries from every reading collection, unfiltered; the Featured /
// All / Cited filtering happens client-side. Add a collection here to include
// its (published) items in the list - no other change needed.
const LIBRARY_READING: { name: CollectionName; label: string }[] = [
  { name: 'books', label: 'Book' },
  { name: 'papers', label: 'Paper' },
  { name: 'reports', label: 'Report' },
  { name: 'declarations', label: 'Declaration' },
  { name: 'articles', label: 'Article' },
  { name: 'standards', label: 'Standard' },
];

// Turn a slug into a fallback display label ("example-press" -> "Example Press").
function humanizeSlug(slug: string): string {
  return slug.replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

// Resolve a referenced entity's slug to its display name by reading the target
// collection's file; falls back to a humanized slug if the file is absent.
function displayName(collection: CollectionName, slug: string): string {
  const filepath = path.join(CONTENT_ROOT, folderOf(collection), `${slug}.md`);
  if (fs.existsSync(filepath)) {
    const { data } = matter(fs.readFileSync(filepath, 'utf8'));
    const name =
      (typeof data.title === 'string' && data.title.trim()) ||
      (typeof data.name === 'string' && data.name.trim());
    if (name) return name;
  }
  return humanizeSlug(slug);
}

// An author slug names a person or, for a work an organisation wrote, an
// organisation (people first, as in resolveAuthorRef).
function authorName(slug: string): string {
  for (const name of ['people', 'organizations'] as const) {
    if (fs.existsSync(path.join(CONTENT_ROOT, folderOf(name), `${slug}.md`))) return displayName(name, slug);
  }
  return humanizeSlug(slug);
}

export function getLibraryReadingIndex(): IndexData {
  const items: IndexItem[] = [];
  for (const { name, label } of LIBRARY_READING) {
    const dir = path.join(CONTENT_ROOT, folderOf(name));
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.md') || file.startsWith('template-') || file.startsWith('_')) continue;
      if (file === 'INDEX.md') continue;
      const slug = file.replace(/\.md$/, '');
      const meta = readMeta(path.join(dir, file));
      const fm = meta.frontmatter;
      if (!isListed(fm)) continue;

      const authors = (Array.isArray(fm.authors) ? fm.authors : [])
        .filter((a): a is string => typeof a === 'string')
        .map(a => authorName(a));

      // Prefer the journal/publication; fall back to the publisher for books.
      const venue =
        (typeof fm.publication === 'string' && displayName('publications', fm.publication)) ||
        (typeof fm.publisher === 'string' && resolvePublisherRef(fm.publisher).label) ||
        undefined;

      const published =
        fm.year != null
          ? String(fm.year)
          : typeof fm.publication_date === 'string'
            ? fm.publication_date.slice(0, 4)
            : undefined;

      items.push({
        url: `${urlPrefixOf(name)}/${slug}`,
        slug,
        title: meta.title,
        summary: meta.summary,
        isFeatured: fm['is-featured'] === true,
        isCited: fm['is-cited'] === true,
        typeLabel: label,
        authors: authors.length ? authors : undefined,
        venue,
        published,
      });
    }
  }
  // Our own works, beside other people's.
  items.push(...worksInLibrary());
  items.sort((a, b) => a.title.localeCompare(b.title));
  return {
    title: 'All library entries',
    description: 'Books, papers, reports, declarations, articles and standards in the Co-Goods library, with our own works among them.',
    items,
  };
}

// /research/tags - tags actually used by any research-collection item
export function getResearchTagsIndex(): IndexData {
  const researchCollections: CollectionName[] = ['insights', 'observations', 'hypotheses'];
  const usedTags = new Set<string>();
  // Reports live under Works but count as research for their tags.
  for (const w of allWorks().filter(w => isReport(w.frontmatter))) {
    for (const t of Array.isArray(w.frontmatter.tags) ? w.frontmatter.tags : []) {
      if (typeof t === 'string') usedTags.add(t);
    }
  }

  for (const name of researchCollections) {
    const dir = path.join(CONTENT_ROOT, folderOf(name));
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir)) {
      if (!file.endsWith('.md')) continue;
      try {
        const { data } = matter(fs.readFileSync(path.join(dir, file), 'utf8'));
        if (isListed(data) && Array.isArray(data.tags)) {
          for (const t of data.tags) {
            if (typeof t === 'string') usedTags.add(t);
          }
        }
      } catch {
        // skip malformed files
      }
    }
  }

  // Resolve each used tag's title from its glossary anchor.
  const items: IndexItem[] = [];
  for (const tag of usedTags) {
    const entry = getGlossaryEntry(tag);
    items.push({
      url: `/tags/${tag}`,
      slug: tag,
      title: entry?.title ?? tag,
    });
  }

  items.sort((a, b) => a.title.localeCompare(b.title));
  return {
    title: 'Tags',
    description: 'Tags that appear in Co-Goods research collections.',
    items,
  };
}

// ---------- Umbrella landings ----------

export interface UmbrellaSection {
  heading: string;
  description?: string;
  url: string;
}

export interface UmbrellaIndexData {
  name: 'resources' | 'research' | 'docs' | 'library';
  title: string;
  description: string;
  sections: UmbrellaSection[];
}

export function getUmbrellaIndex(
  name: 'resources' | 'research' | 'docs' | 'library',
): UmbrellaIndexData {
  switch (name) {
    case 'docs':
      return {
        name,
        title: 'Docs',
        description:
          'How Co-Goods works and how to take part.',
        // Same groups, order, names and summaries as the docs sidebar.
        sections: (['contributing', 'guides', 'conventions', 'schemas', 'licensing'] as const).map(n => ({
          heading: collections[n].label ?? collections[n].name.charAt(0).toUpperCase() + collections[n].name.slice(1),
          url: urlPrefixOf(n),
          description: collections[n].description ?? '',
        })),
      };
    case 'library':
      return {
        name,
        title: 'Library',
        description:
          'Bibliographic items - books, papers, reports, declarations, articles, standards, and publications.',
        sections: [
          { heading: 'Books', url: urlPrefixOf('books'), description: 'Books in the Co-Goods library.' },
          { heading: 'Papers', url: urlPrefixOf('papers'), description: 'Papers in the Co-Goods library.' },
          { heading: 'Reports', url: urlPrefixOf('reports'), description: 'Reports, white papers and guidelines issued by organisations.' },
          { heading: 'Declarations', url: urlPrefixOf('declarations'), description: 'Manifestos, declarations, charters and open letters.' },
          { heading: 'Articles', url: urlPrefixOf('articles'), description: 'Magazine, web, and other non-academic articles.' },
          { heading: 'Standards', url: urlPrefixOf('standards'), description: 'Standards and specifications we reference.' },
          { heading: 'Publications', url: urlPrefixOf('publications'), description: 'Journals and channels carrying library items.' },
          { heading: 'Publishers', url: LIBRARY_PUBLISHERS_PREFIX, description: 'Organisations that publish works in the library.' },
        ],
      };
    case 'resources':
      return {
        name,
        title: 'Resources',
        description:
          'Things you can use - our works, encyclopedic reference, term definitions, recommended reading, and (later) tools and templates.',
        sections: [
          { heading: 'Works', url: urlPrefixOf('works'), description: 'Our own heavy pieces: the manifesto and the reports.' },
          { heading: 'Wiki', url: urlPrefixOf('wiki'), description: 'Concept reference, neutral and encyclopedic.' },
          { heading: 'Glossary', url: urlPrefixOf('glossary'), description: 'Definitions of terms used across the site.' },
          { heading: 'Library', url: '/resources/library', description: 'Recommended reading and reference.' },
        ],
      };
    case 'research':
      return {
        name,
        title: 'Research',
        description:
          'The epistemic chain - what we have observed, what we have synthesised, what we are testing.',
        sections: [
          { heading: 'Insights', url: urlPrefixOf('insights'), description: 'Atomic findings synthesising observations and sources.' },
          { heading: 'Observations', url: urlPrefixOf('observations'), description: 'External signals from the world.' },
          { heading: 'Hypotheses', url: urlPrefixOf('hypotheses'), description: 'Testable predictions building on insights.' },
          { heading: 'Reports', url: '/research/reports', description: 'Reports that test our hypotheses. They live under Works.' },
          { heading: 'Sources', url: '/research/sources', description: 'Library entries cited in research.' },
          { heading: 'Authors', url: '/research/authors', description: 'Cited and external authors referenced in research.' },
          { heading: 'Tags', url: '/research/tags', description: 'Tags appearing in research collections.' },
        ],
      };
  }
}

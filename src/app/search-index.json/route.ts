import { readMarkdownFile } from '@/lib/content/reader.mjs';
import { enumerateAllParams } from '@/lib/content/enumerate';
import { resolveUrl } from '@/lib/content/resolver';
import { allTags, allTopics } from '@/lib/content/glossary';
import { isListed } from '@/lib/content/visibility';
import { maskCode } from '@/lib/codeRegions';

// Build-time search index. A force-static route handler: Next prerenders it to
// a flat /search-index.json at build, so search costs nothing at runtime - the
// client fetches this once and queries it in the browser (see SearchField).
//
// We index every page backed by a single source file (collection items +
// plain-page standalones), reusing the same URL enumeration the catch-all
// route uses. Derived/index/umbrella pages are skipped (no single source).
export const dynamic = 'force-static';

interface SearchDoc {
  id: string;
  url: string;
  title: string;
  collection?: string;
  summary?: string;
  tags?: string[];
  text: string;
}

// Strip markdown/wikilink/fence noise to plain-ish text for indexing.
function plainText(md: string): string {
  return maskCode(md, code => (code.startsWith('`') && !code.includes('\n') ? code.replace(/`/g, '') : ' '))
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function GET() {
  const docs: SearchDoc[] = [];

  for (const { slug } of enumerateAllParams()) {
    const resolved = resolveUrl(slug);
    if (!resolved) continue;
    if (resolved.kind !== 'page' && resolved.kind !== 'standalone') continue;

    const url = '/' + slug.join('/');
    try {
      const { frontmatter: data, body: content } = readMarkdownFile(resolved.filepath);
      // Archived and unlisted records stay reachable but are not searchable.
      if (!isListed(data)) continue;
      const title =
        (typeof data.title === 'string' && data.title.trim()) ||
        (typeof data.name === 'string' && data.name.trim()) ||
        content.match(/^#\s+(.+)$/m)?.[1]?.trim() ||
        slug[slug.length - 1];
      const tags = Array.isArray(data.tags)
        ? data.tags.filter((t): t is string => typeof t === 'string')
        : undefined;

      docs.push({
        id: url,
        url,
        title: String(title),
        collection: resolved.kind === 'page' ? resolved.collection.name : undefined,
        summary: typeof data.summary === 'string' ? data.summary : undefined,
        tags,
        text: plainText(content).slice(0, 2000),
      });
    } catch {
      // Skip anything unreadable rather than failing the whole index.
    }
  }

  // Derived concept hubs (topics + tags) aren't single-source pages, so they're
  // not in the loop above - add them so concept links hover-preview and are
  // searchable. Their preview text is the glossary anchor's definition.
  for (const e of allTopics()) {
    docs.push({ id: `/topics/${e.slug}`, url: `/topics/${e.slug}`, title: e.title, collection: 'topic', summary: e.definition, text: e.definition ?? '' });
  }
  for (const e of allTags()) {
    docs.push({ id: `/tags/${e.slug}`, url: `/tags/${e.slug}`, title: e.title, collection: 'tag', summary: e.definition, text: e.definition ?? '' });
  }

  return Response.json(docs);
}

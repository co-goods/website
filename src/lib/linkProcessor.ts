/**
 * Converts Obsidian wikilinks to website-compatible markdown links.
 *
 * Syntaxes:
 *
 * 1. **Qualified-path** (the Co-Goods convention): the wikilink path
 *    mirrors the folder layout in the content repo. The URL is the same
 *    path with a leading slash. For example:
 *
 *      [[research/insights/foo]]
 *        → /research/insights/foo
 *
 *      [[resources/wiki/network-coordination]]
 *        → /resources/wiki/network-coordination
 *
 *      [[journal/on-collaboration]]
 *        → /journal/on-collaboration
 *
 *      [[people/jane-doe|Jane Doe]]
 *        → /people/jane-doe (link text: "Jane Doe")
 *
 *      [[resources/library/publications/example-journal]]
 *        → /resources/library/publications/example-journal
 *
 *    The first segment must be a recognised umbrella (`research`,
 *    `resources`) or a top-level collection name (`journal`, `people`,
 *    `tags`, `organizations`, `topics`, `docs`). Other shapes
 *    fall through to the topic page.
 *
 * 2. **Bare-slug** (no slash): falls through to /topics/<slug>. The
 *    topic-aggregation page is the natural concept-level destination
 *    for an unqualified reference. Build-time validation against a
 *    slug index is a later phase.
 */

import { collections, CollectionName } from './content/collections';
import { resolveLicense, licenseSentinel } from './licenses';
import { conceptUrl } from './content/glossary';
import { maskCode } from './codeRegions';
import { publisherOrganizationPath, LIBRARY_PUBLISHERS_PREFIX } from './content/refs';

export interface LinkOptions {
  // On a library item, a link to a publishing organisation goes to its page
  // under the library rather than the organisation page. Content always links
  // the canonical `[[organizations/<slug>]]`; the site picks the path.
  publishersInLibrary?: boolean;
}

// First-segment vocabulary recognised in qualified wikilinks. Umbrellas
// + top-level collections.
const RECOGNISED_FIRST_SEGMENTS: Set<string> = new Set([
  'research',
  'resources',
  'journal',
  'people',
  'organizations',
  'topics',
  'docs',
]);

function isQualified(linkPath: string): boolean {
  if (!linkPath.includes('/')) return false;
  const first = linkPath.split('/')[0];
  return RECOGNISED_FIRST_SEGMENTS.has(first);
}

// For a qualified wikilink path, the URL is simply the path with a
// leading slash. The folder structure in the content repo mirrors the
// URL groupings, so wikilink path === URL path.
function buildUrlFromQualifiedPath(linkPath: string): string {
  return `/${linkPath}`;
}

// Mask out code regions (fenced blocks, including nested fences, and inline
// spans) before running the wikilink regex, so wikilinks inside code stay as
// literal syntax rather than getting rewritten into link syntax. After
// processing, restore the originals.
function withCodeRegionsMasked(content: string, transform: (s: string) => string): string {
  const placeholders: string[] = [];
  const masked = maskCode(content, match => {
    placeholders.push(match);
    return `\x00CODE_${placeholders.length - 1}\x00`;
  });

  let result = transform(masked);
  for (let i = 0; i < placeholders.length; i++) {
    result = result.replace(`\x00CODE_${i}\x00`, placeholders[i]);
  }
  return result;
}

function transformWikilinks(content: string, opts: LinkOptions = {}): string {
  const qualifiedUrl = (linkPath: string): string => {
    const org = /^organizations\/([a-z0-9-]+)$/.exec(linkPath);
    if (opts.publishersInLibrary && org && publisherOrganizationPath(org[1])) {
      return `${LIBRARY_PUBLISHERS_PREFIX}/${org[1]}`;
    }
    return buildUrlFromQualifiedPath(linkPath);
  };

  // 0. Inline license reference: [[license:CC-BY-4.0]] → an inline license chip.
  //    Emits a sentinel (swapped for chip HTML after sanitization - see
  //    licenses.ts). Runs first; the generic handlers below only match lowercase,
  //    slash-only paths, so a license token (colon + uppercase) never reaches them.
  content = content.replace(
    /\[\[license:\s*([A-Za-z0-9.+-]+)(?:\|[^\]]+)?\]\]/g,
    (_match, id) => (resolveLicense(id) ? licenseSentinel(id) : id),
  );

  // 1. Wikilink with display text: [[path|Display]]
  content = content.replace(
    /\[\[([a-z0-9\-/]+)\|([^\]]+)\]\]/g,
    (_match, linkPath, display) => {
      if (isQualified(linkPath)) {
        return `[${display}](${qualifiedUrl(linkPath)})`;
      }
      // Bare slug = a glossary concept: topic hub if topic, else glossary entry
      // (aliases resolve to their host). Unknown concepts fall through to the
      // glossary URL (which 404s) and are caught by the build-time link check.
      return `[${display}](${conceptUrl(linkPath) ?? `/resources/glossary/${linkPath}`})`;
    },
  );

  // 2. Wikilink without display text: [[path]]
  content = content.replace(
    /\[\[([a-z0-9\-/]+)\]\]/g,
    (_match, linkPath) => {
      if (isQualified(linkPath)) {
        const lastSegment = linkPath.split('/').pop();
        return `[${lastSegment}](${qualifiedUrl(linkPath)})`;
      }
      return `[${linkPath}](${conceptUrl(linkPath) ?? `/resources/glossary/${linkPath}`})`;
    },
  );

  return content;
}

export function processObsidianLinks(content: string, opts: LinkOptions = {}): string {
  return withCodeRegionsMasked(content, s => transformWikilinks(s, opts));
}

// Re-exported for use by other modules if they need the recognised set.
export const _recognisedFirstSegments: Set<string> = RECOGNISED_FIRST_SEGMENTS;
export const _knownCollections: Set<string> = new Set<string>(Object.keys(collections));
export type _CollectionName = CollectionName;

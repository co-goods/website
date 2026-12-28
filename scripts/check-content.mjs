#!/usr/bin/env node
/**
 * Build-time content check. Runs as `prebuild`, so `next build` runs it first.
 *
 * Fails the build only on broken structure:
 *   - a file whose frontmatter does not parse as YAML (the file is named)
 *   - `authors:` / `editor:` / `contributors:` slug with no people/ entry (on a library item an
 *     author may also be an organisation)
 *   - a slug used by both a person and an organisation
 *   - `publisher:` slug with no organisation or person entry
 *   - `publication:` slug with no library publication entry
 *   - `sources_by_author:` slug with no library work
 *
 * Everything else is a warning, printed as one list the editors read at each
 * release:
 *   1. links to records that do not exist, by target, with how many records
 *      link to each (these render as "wanted" pages on the site)
 *   2. `tags:` / `topics:` entries that are not a glossary entry flagged
 *      `tag: true` / `topic: true`
 *   3. glossary entries flagged `tag: true` / `topic: true` that no record uses
 *   4. links to archived records
 *   5. wiki articles with no glossary entry on the same slug
 *
 * Reads the same CONTENT_ROOT the app uses (honours CONTENT_DIR for local runs).
 */
import fs from 'fs';
import path from 'path';
import { readMarkdownFile } from '../src/lib/content/reader.mjs';

const CONTENT_ROOT = process.env.CONTENT_DIR
  ? path.resolve(process.env.CONTENT_DIR.replace(/^~(?=$|\/)/, process.env.HOME || ''))
  : path.join(process.cwd(), 'content');

const errors = [];
const rel = f => path.relative(CONTENT_ROOT, f);

// ---- reading ----
function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const full = path.join(dir, name);
    if (fs.statSync(full).isDirectory()) {
      if (name === '_archive' || name.startsWith('_') || name.startsWith('.')) continue;
      walk(full, out);
    } else if (name.endsWith('.md') && !name.startsWith('template-') && name !== 'INDEX.md') {
      out.push(full);
    }
  }
  return out;
}

// Every file is parsed once. A file that does not parse is an error that names
// the file, and is left out of the checks below.
const parsed = new Map();
for (const file of walk(CONTENT_ROOT)) {
  if (rel(file).startsWith('templates')) continue;
  try {
    const { frontmatter: data, body: content } = readMarkdownFile(file);
    parsed.set(file, { data, content });
  } catch (e) {
    const reason = String(e && e.reason ? e.reason : e && e.message ? e.message : e).split('\n')[0];
    const line = e && e.mark && typeof e.mark.line === 'number' ? ` (frontmatter line ${e.mark.line + 1})` : '';
    errors.push(`${rel(file)}: frontmatter does not parse as YAML${line}: ${reason}`);
  }
}
const under = dir => [...parsed.keys()].filter(f => rel(f).startsWith(dir + '/'));
const slugOf = (file, data) => String(data.slug || path.basename(file, '.md'));
const statusOf = data => (data.status === 'unpublished' || data.status === 'archived' ? data.status : 'published');

// ---- glossary index ----
const tagOk = new Set();
const topicOk = new Set();
const conceptSlugs = new Set();      // every concept slug + alias
const glossarySlugs = new Set();     // slugs only
const archivedConcepts = new Set();
const aliasKey = a => a.trim().toLowerCase().replace(/\s+/g, '-');
for (const file of under('resources/glossary')) {
  const { data } = parsed.get(file);
  const slug = slugOf(file, data);
  conceptSlugs.add(slug);
  glossarySlugs.add(slug);
  if (data.is_tag === true) tagOk.add(slug);
  if (data.is_topic === true) topicOk.add(slug);
  if (statusOf(data) === 'archived') archivedConcepts.add(slug);
  for (const a of Array.isArray(data.aliases) ? data.aliases : []) conceptSlugs.add(aliasKey(String(a)));
}

// ---- entity indexes ----
const slugsIn = dir => new Set(under(dir).map(f => slugOf(f, parsed.get(f).data)));
const peopleSlugs = slugsIn('people');
const organisationSlugs = slugsIn('organizations');
const publisherSlugs = new Set([...organisationSlugs, ...peopleSlugs]);
// A library item can credit an organisation as its author.
const libraryAuthorSlugs = new Set([...peopleSlugs, ...organisationSlugs]);
const publicationSlugs = slugsIn('resources/library/publications');
const libraryWorkSlugs = new Set([
  ...slugsIn('resources/library/books'),
  ...slugsIn('resources/library/papers'),
  ...slugsIn('resources/library/reports'),
  ...slugsIn('resources/library/declarations'),
  ...slugsIn('resources/library/articles'),
  ...slugsIn('resources/library/standards'),
]);

// ---- structure: references that must resolve (errors) ----
// Author and publisher fields look a slug up in both folders, so a slug in both
// would be ambiguous.
for (const slug of peopleSlugs) {
  if (organisationSlugs.has(slug)) errors.push(`people/${slug}.md and organizations/${slug}.md: the same slug is used for a person and an organisation`);
}
const records = [...parsed.keys()].filter(f => !rel(f).startsWith('resources/glossary') && !rel(f).startsWith('docs'));
for (const file of records) {
  const { data } = parsed.get(file);
  for (const [field, set, label] of [
    rel(file).startsWith('resources/library/')
      ? ['authors', libraryAuthorSlugs, 'person or organisation']
      : ['authors', peopleSlugs, 'person'],
    ['sources_by_author', libraryWorkSlugs, 'library work'],
  ]) {
    for (const v of Array.isArray(data[field]) ? data[field] : []) {
      if (typeof v === 'string' && v.trim() && !set.has(v.trim())) {
        errors.push(`${rel(file)}: ${field}: '${v}' has no ${label} entry`);
      }
    }
  }
  // A contributor is a person or an organisation that has an entry.
  for (const c of Array.isArray(data.contributors) ? data.contributors : []) {
    const slug = typeof c === 'string' ? c : c && typeof c === 'object' ? c.contributor : undefined;
    if (typeof slug === 'string' && slug.trim() && !libraryAuthorSlugs.has(slug.trim())) {
      errors.push(`${rel(file)}: contributors: '${slug}' has no person or organisation entry`);
    }
  }
  for (const [field, set, label] of [
    ['editor', peopleSlugs, 'person'],
    ['publisher', publisherSlugs, 'organisation or person'],
    ['publication', publicationSlugs, 'publication'],
  ]) {
    const v = data[field];
    if (typeof v === 'string' && v.trim() && !set.has(v.trim())) {
      errors.push(`${rel(file)}: ${field}: '${v}' has no ${label} entry`);
    }
  }
}

// ---- warnings ----
// Our own works, by slug: a single file, or a folder per version.
const worksDir = path.join(CONTENT_ROOT, 'resources/works');
const workSlugs = new Set(fs.existsSync(worksDir)
  ? fs.readdirSync(worksDir).filter(e => !e.startsWith('_') && !e.startsWith('.') && e !== 'INDEX.md').map(e => e.replace(/\.md$/, ''))
  : []);
const missingTargets = new Map();   // target → Set of linking files
const addMissing = (target, file) => {
  if (!missingTargets.has(target)) missingTargets.set(target, new Set());
  missingTargets.get(target).add(rel(file));
};
const archivedLinks = [];
const badTags = [];
const usedTags = new Set();
const usedTopics = new Set();

// Does a qualified wikilink path name an existing file? Folder = URL, with
// two exceptions: glossary letter-folders, and works (a file or a folder per
// version).
const archivedFiles = new Set([...parsed].filter(([, v]) => statusOf(v.data) === 'archived').map(([f]) => rel(f)));
function qualifiedTarget(target) {
  const t = target.replace(/#.*$/, '').replace(/\/$/, '');
  const parts = t.split('/');
  if (parts[0] === 'topics' || parts[0] === 'tags') return { exists: true };
  if (parts[0] === 'resources' && parts[1] === 'glossary' && parts.length === 3) {
    return { exists: conceptSlugs.has(parts[2]), archived: archivedConcepts.has(parts[2]) };
  }
  if (parts[0] === 'resources' && parts[1] === 'works' && parts.length >= 3) {
    const flat = path.join(CONTENT_ROOT, 'resources/works', `${parts[2]}.md`);
    const dir = path.join(CONTENT_ROOT, 'resources/works', parts[2]);
    return { exists: fs.existsSync(flat) || fs.existsSync(dir), archived: archivedFiles.has(`resources/works/${parts[2]}.md`) };
  }
  const file = `${t}.md`;
  if (fs.existsSync(path.join(CONTENT_ROOT, file))) return { exists: true, archived: archivedFiles.has(file) };
  // A folder with an index or README counts (e.g. docs groups).
  if (fs.existsSync(path.join(CONTENT_ROOT, t)) && fs.statSync(path.join(CONTENT_ROOT, t)).isDirectory()) return { exists: true };
  return { exists: false };
}

// Code regions are skipped, found as Markdown does: a fence of three or more
// backticks or tildes closes only at a line of the same character at least as
// long (so fences can nest), and inline spans close on an equal run. A copy of
// maskCode in src/lib/codeRegions.ts; keep the two in step.
const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const INLINE_CODE = /(`+)(?!`)[^\n]*?(?<!`)\1(?!`)/g;
function maskCode(text, replace) {
  const out = [];
  let prose = [];
  let block = [];
  let fence = null;
  const flushProse = () => {
    if (prose.length) out.push(prose.join('\n').replace(INLINE_CODE, m => replace(m)));
    prose = [];
  };
  for (const line of text.split('\n')) {
    if (!fence) {
      const m = FENCE_OPEN.exec(line);
      if (m && !(m[1][0] === '`' && line.slice(m[0].length).includes('`'))) {
        flushProse();
        fence = { ch: m[1][0], len: m[1].length };
        block = [line];
      } else {
        prose.push(line);
      }
      continue;
    }
    block.push(line);
    const t = line.trim();
    if (t.length >= fence.len && [...t].every(c => c === fence.ch)) {
      out.push(replace(block.join('\n')));
      fence = null;
      block = [];
    }
  }
  if (fence) out.push(replace(block.join('\n')));
  flushProse();
  return out.join('\n');
}
const wikilink = /\[\[([^\]]+)\]\]/g;
for (const [file, { data, content }] of parsed) {
  // 1 + 4: links in bodies
  const body = maskCode(content, () => '');
  let m;
  while ((m = wikilink.exec(body))) {
    const target = m[1].split('|')[0].trim();
    if (target.startsWith('license:')) continue;
    if (target.includes('/')) {
      const r = qualifiedTarget(target);
      if (!r.exists) addMissing(target, file);
      else if (r.archived) archivedLinks.push(`${rel(file)} → ${target}`);
    } else if (!conceptSlugs.has(target) && !conceptSlugs.has(aliasKey(target))) {
      addMissing(`resources/glossary/${target}`, file);
    } else if (archivedConcepts.has(target)) {
      archivedLinks.push(`${rel(file)} → [[${target}]]`);
    }
  }
  // 1: glossary relationships that name a missing concept
  for (const t of Array.isArray(data?.relationships?.related_terms) ? data.relationships.related_terms : []) {
    if (!conceptSlugs.has(String(t))) addMissing(`resources/glossary/${t}`, file);
  }
  for (const t of Array.isArray(data.not_to_be_confused_with) ? data.not_to_be_confused_with : []) {
    if (typeof t === 'string' && t.trim() && !conceptSlugs.has(t.trim())) addMissing(`resources/glossary/${t.trim()}`, file);
  }
  // 1: a source that is neither in the library nor one of our works is wanted
  for (const s of Array.isArray(data.sources) ? data.sources : []) {
    if (typeof s !== 'string' || !s.trim()) continue;
    const slug = s.trim();
    if (!libraryWorkSlugs.has(slug) && !publicationSlugs.has(slug) && !workSlugs.has(slug)) addMissing(`resources/library/${slug}`, file);
  }
  // 2 + 3: tags and topics
  if (rel(file).startsWith('docs')) continue;
  for (const t of Array.isArray(data.tags) ? data.tags : []) {
    if (typeof t !== 'string') continue;
    usedTags.add(t);
    if (!tagOk.has(t)) badTags.push(`${rel(file)}: tags: '${t}' is ${glossarySlugs.has(t) ? 'a glossary entry not flagged tag: true' : 'not a glossary entry'}`);
  }
  for (const t of Array.isArray(data.topics) ? data.topics : []) {
    if (typeof t !== 'string') continue;
    usedTopics.add(t);
    if (!topicOk.has(t)) badTags.push(`${rel(file)}: topics: '${t}' is ${glossarySlugs.has(t) ? 'a glossary entry not flagged topic: true' : 'not a glossary entry'}`);
  }
}
const unusedFlags = [
  ...[...tagOk].filter(t => !usedTags.has(t)).map(t => `${t} (tag)`),
  ...[...topicOk].filter(t => !usedTopics.has(t)).map(t => `${t} (topic)`),
].sort();

// 5: wiki articles need a glossary entry first
const wikiWithoutGlossary = [...slugsIn('resources/wiki')].filter(s => !glossarySlugs.has(s)).sort();

// ---- report ----
const sections = [
  ['Links to records that do not exist (they show as "wanted" pages)',
    [...missingTargets].sort((a, b) => b[1].size - a[1].size || a[0].localeCompare(b[0]))
      .map(([t, files]) => `${t}  (${files.size}: ${[...files].sort().join(', ')})`)],
  ['Tags and topics that are not flagged glossary entries', badTags.sort()],
  ['Glossary entries flagged as tag or topic that no record uses', unusedFlags],
  ['Links to archived records', archivedLinks.sort()],
  ['Wiki articles with no glossary entry on the same slug', wikiWithoutGlossary],
];
const warningCount = sections.reduce((n, [, items]) => n + items.length, 0);
if (warningCount) {
  console.warn(`\n⚠ Content warnings (${warningCount}), for the editors:`);
  for (const [heading, items] of sections) {
    if (!items.length) continue;
    console.warn(`\n  ${heading} (${items.length}):`);
    for (const i of items) console.warn('    - ' + i);
  }
  console.warn('');
}

if (errors.length) {
  console.error(`\n✖ Content check failed (${errors.length}):\n`);
  for (const e of errors.sort()) console.error('  - ' + e);
  console.error('\nFix the files above: broken frontmatter or a reference to a record that must exist.\n');
  process.exit(1);
}
console.log(`✓ Content check passed (${conceptSlugs.size} concepts, ${parsed.size} files${warningCount ? `, ${warningCount} warnings` : ''}).`);

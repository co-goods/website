// The one place a markdown file's frontmatter is read.
//
// Every page, listing, the search index and the content check go through
// here, so a change to how frontmatter is read or shaped is a change in this
// file only. Plain JavaScript, so the content check (a node script) and the
// app share the same code.
import fs from 'fs';
import matter from 'gray-matter';

/**
 * @typedef {object} MarkdownFile
 * @property {Record<string, unknown>} frontmatter  The parsed YAML frontmatter.
 * @property {string} body                          The markdown below it.
 * @property {boolean} legacy                       True when the file was written in the
 *                                                  earlier shape and its fields were mapped.
 */

// ---- The earlier frontmatter shape ----
//
// Files written before the templates restarted at 0.0.1 use other field
// names. They are mapped here to the current names, so the rest of the site
// reads one shape. This section goes when no such file is left.

// Templates were named after one entry; they are now named after the collection.
const LEGACY_TEMPLATES = {
  person: 'people',
  organization: 'organizations',
  book: 'books',
  paper: 'papers',
  report: 'reports',
  declaration: 'declarations',
  article: 'articles',
  standard: 'standards',
  publication: 'publications',
  observation: 'observations',
  insight: 'insights',
  hypothesis: 'hypotheses',
  'glossary-item': 'glossary',
  'wiki-article': 'wiki',
  doc: 'docs',
};

// Earlier name, current name. The earlier field is dropped; a value already
// under the current name wins.
const LEGACY_RENAMES = [
  ['name', 'title'],
  ['summary', 'description'],
  ['bio', 'description'],
  ['publishedAt', 'published_at'],
  ['issued', 'issued_at'],
  ['example', 'is_example'],
  ['listed', 'is_listed'],
  ['tag', 'is_tag'],
  ['topic', 'is_topic'],
  ['is-featured', 'is_featured'],
  ['open_access', 'is_open_access'],
  ['peer_reviewed', 'is_peer_reviewed'],
  ['validation-status', 'validation_status'],
  ['test-design', 'test_design'],
  ['year-of-observation', 'year_of_observation'],
  ['language', 'work_language'],
];

const LEGACY_CONTACT_FIELDS = ['website', 'github', 'orcid', 'email'];
const LEGACY_IDENTIFIER_FIELDS = ['isbn', 'doi'];

const filled = v => v !== undefined && v !== null && !(typeof v === 'string' && !v.trim());

/**
 * A file is in the earlier shape when it names its collection in a field of
 * its own, or follows a template under its earlier name.
 *
 * @param {Record<string, unknown>} fm
 */
function isLegacy(fm) {
  return 'collection' in fm || (typeof fm.template === 'string' && fm.template in LEGACY_TEMPLATES);
}

/**
 * Map frontmatter in the earlier shape to the current field names.
 * Returns a new object; the input is left as it was.
 *
 * @param {Record<string, unknown>} legacy
 * @returns {Record<string, unknown>}
 */
function fromLegacy(legacy) {
  const fm = { ...legacy };
  const template = typeof fm.template === 'string' ? fm.template : '';

  for (const [from, to] of LEGACY_RENAMES) {
    if (!(from in fm)) continue;
    if (!filled(fm[to])) fm[to] = fm[from];
    delete fm[from];
  }
  if (template === 'publication' && 'publication_type' in fm) {
    if (!filled(fm.kind)) fm.kind = fm.publication_type;
    delete fm.publication_type;
  }
  if (template === 'standard' && 'version' in fm) {
    fm.standard_version = fm.version;
    delete fm.version;
  }

  // website, github, orcid, email -> contact: [{ type, value }]
  const contact = Array.isArray(fm.contact) ? [...fm.contact] : [];
  for (const type of LEGACY_CONTACT_FIELDS) {
    if (filled(fm[type])) contact.push({ type, value: fm[type] });
    delete fm[type];
  }
  if (contact.length) fm.contact = contact;

  // isbn, doi -> identifiers: [{ type, value }], ahead of any already listed
  const identifiers = [];
  for (const type of LEGACY_IDENTIFIER_FIELDS) {
    if (filled(fm[type])) identifiers.push({ type, value: fm[type] });
    delete fm[type];
  }
  if (identifiers.length) fm.identifiers = [...identifiers, ...(Array.isArray(fm.identifiers) ? fm.identifiers : [])];

  // coverImage -> image: { source }
  if (filled(fm.coverImage) && !filled(fm.image)) fm.image = { source: fm.coverImage };
  delete fm.coverImage;

  // key_publications: [text] -> known_for: [{ type: text, value }]
  if (Array.isArray(fm.key_publications) && !filled(fm.known_for)) {
    fm.known_for = fm.key_publications.filter(filled).map(value => ({ type: 'text', value }));
  }
  delete fm.key_publications;

  // contributors: [slug] -> [{ contributor, roles }]; added-by is the writer.
  const contributors = (Array.isArray(fm.contributors) ? fm.contributors : [])
    .filter(filled)
    .map(c => (typeof c === 'string' ? { contributor: c, roles: [] } : c));
  if (filled(fm['added-by'])) {
    const writer = contributors.find(c => c.contributor === fm['added-by']);
    if (writer) writer.roles = [...new Set([...(writer.roles ?? []), 'writer'])];
    else contributors.push({ contributor: fm['added-by'], roles: ['writer'] });
  }
  if (contributors.length) fm.contributors = contributors;
  else delete fm.contributors;
  if (filled(fm.added) && !filled(fm.created)) fm.created = fm.added;
  delete fm['added-by'];
  delete fm.added;

  // The third stage was called `entry` (and before that `published`).
  if (fm.stage === 'entry' || fm.stage === 'published') fm.stage = 'reviewed';

  if (template in LEGACY_TEMPLATES) fm.template = LEGACY_TEMPLATES[template];
  delete fm.collection;
  return fm;
}

// A date written without quotes is read by YAML as a date, one written with
// quotes as text. The site gets text either way: `2026-11-01`.
const DATE_FIELDS = ['created', 'updated', 'published_at', 'issued_at'];

/** @param {Record<string, unknown>} fm */
function datesAsText(fm) {
  for (const field of DATE_FIELDS) {
    const value = fm[field];
    if (value instanceof Date && !Number.isNaN(value.getTime())) fm[field] = value.toISOString().slice(0, 10);
  }
  return fm;
}

/**
 * Split a markdown source into frontmatter and body, with the frontmatter in
 * the current shape whichever shape the file is written in.
 * Throws when the frontmatter is not valid YAML.
 *
 * @param {string} raw
 * @returns {MarkdownFile}
 */
export function parseMarkdownFile(raw) {
  const { data, content } = matter(raw);
  const legacy = isLegacy(data);
  return { frontmatter: datesAsText(legacy ? fromLegacy(data) : { ...data }), body: content, legacy };
}

/** @type {Map<string, { mtimeMs: number, file: MarkdownFile }>} */
const cache = new Map();

/**
 * Read a markdown file from disk. A file is parsed once and kept until it
 * changes on disk, so a build that asks for the same file many times reads it
 * once, and a dev server still picks up edits.
 * Throws when the file is missing or its frontmatter is not valid YAML.
 *
 * @param {string} filepath
 * @returns {MarkdownFile}
 */
export function readMarkdownFile(filepath) {
  const { mtimeMs } = fs.statSync(filepath);
  const hit = cache.get(filepath);
  if (hit && hit.mtimeMs === mtimeMs) return hit.file;
  const file = parseMarkdownFile(fs.readFileSync(filepath, 'utf8'));
  cache.set(filepath, { mtimeMs, file });
  return file;
}

/**
 * Read only the frontmatter of a markdown file.
 *
 * @param {string} filepath
 * @returns {Record<string, unknown>}
 */
export function readFrontmatter(filepath) {
  return readMarkdownFile(filepath).frontmatter;
}

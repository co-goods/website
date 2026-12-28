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
 */

/**
 * Split a markdown source into frontmatter and body.
 * Throws when the frontmatter is not valid YAML.
 *
 * @param {string} raw
 * @returns {MarkdownFile}
 */
export function parseMarkdownFile(raw) {
  const { data, content } = matter(raw);
  return { frontmatter: data, body: content };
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

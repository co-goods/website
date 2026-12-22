import fs from 'fs';
import path from 'path';
import matter from 'gray-matter';
import { CONTENT_ROOT } from './paths';

// Works (/resources/works) are our own heavy pieces: the manifesto and the
// reports. A work is either a single file (resources/works/<slug>.md) or a
// report with a folder per version (resources/works/<slug>/<version>/<slug>.md),
// served at /resources/works/<slug> (latest) and /resources/works/<slug>/<version>.

export const WORKS_FOLDER = 'resources/works';

// `kind` values that are reports; the manifesto is a work but not a report.
export const REPORT_KINDS = ['lightpaper', 'whitepaper', 'position-paper', 'model-paper', 'pilot-report'];

export const WORK_KIND_LABELS: Record<string, string> = {
  manifesto: 'Manifesto',
  lightpaper: 'Lightpaper',
  whitepaper: 'Whitepaper',
  'position-paper': 'Position paper',
  'model-paper': 'Model paper',
  'pilot-report': 'Pilot report',
};

export interface Work {
  slug: string;
  filepath: string;
  version?: string;      // set for a versioned report (its latest version)
  versions: string[];    // all versions, oldest first; empty for a single file
  frontmatter: Record<string, unknown>;
}

function worksRoot(): string {
  return path.join(CONTENT_ROOT, WORKS_FOLDER);
}

function versionsOf(dir: string): string[] {
  return fs.readdirSync(dir)
    .filter(v => v.startsWith('v') && fs.statSync(path.join(dir, v)).isDirectory())
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
}

// The file for a work, at a given version or the latest. Null if none.
export function workFile(slug: string, version?: string): { filepath: string; version?: string } | null {
  const root = worksRoot();
  const flat = path.join(root, `${slug}.md`);
  if (!version && fs.existsSync(flat)) return { filepath: flat };
  const dir = path.join(root, slug);
  if (!fs.existsSync(dir) || !fs.statSync(dir).isDirectory()) return null;
  const versions = versionsOf(dir);
  const v = version ?? versions[versions.length - 1];
  if (!v) return null;
  const filepath = path.join(dir, v, `${slug}.md`);
  return fs.existsSync(filepath) ? { filepath, version: v } : null;
}

export function allWorks(): Work[] {
  const root = worksRoot();
  if (!fs.existsSync(root)) return [];
  const works: Work[] = [];
  for (const entry of fs.readdirSync(root)) {
    if (entry.startsWith('_') || entry.startsWith('.') || entry === 'INDEX.md') continue;
    const full = path.join(root, entry);
    if (entry.endsWith('.md')) {
      const slug = entry.replace(/\.md$/, '');
      works.push({ slug, filepath: full, versions: [], frontmatter: matter(fs.readFileSync(full, 'utf8')).data });
    } else if (fs.statSync(full).isDirectory()) {
      const versions = versionsOf(full);
      const latest = versions[versions.length - 1];
      const filepath = latest ? path.join(full, latest, `${entry}.md`) : '';
      if (!filepath || !fs.existsSync(filepath)) continue;
      works.push({ slug: entry, filepath, version: latest, versions, frontmatter: matter(fs.readFileSync(filepath, 'utf8')).data });
    }
  }
  return works;
}

// A work is not a library record, but it is listed in the library beside other
// people's, under the type it would have there: a report, or (the manifesto) a
// declaration.
export type LibraryType = 'reports' | 'declarations';

export function libraryTypeOf(fm: Record<string, unknown>): LibraryType | null {
  if (isReport(fm)) return 'reports';
  if (fm.kind === 'manifesto') return 'declarations';
  return null;
}

export function isReport(fm: Record<string, unknown>): boolean {
  return typeof fm.kind === 'string' && REPORT_KINDS.includes(fm.kind);
}

// Reports that name this hypothesis in their `hypotheses:` list (the
// "Tested in" line on a hypothesis).
export function reportsTesting(hypothesisSlug: string): Work[] {
  return allWorks().filter(w =>
    isReport(w.frontmatter) &&
    Array.isArray(w.frontmatter.hypotheses) &&
    w.frontmatter.hypotheses.includes(hypothesisSlug),
  );
}

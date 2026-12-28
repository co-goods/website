import fs from 'fs';
import path from 'path';
import { readFrontmatter } from './content/reader.mjs';
import { CONTENT_ROOT } from './content/paths';
import { rolesOf } from './content/roles';
import { isListed } from './content/visibility';
import { firstOfType } from './content/fields';

// People are markdown items in the content repo (content/people/<slug>.md).
// This loads their frontmatter for listing surfaces like the Core Team grid -
// the `team` block reads it. (Full profiles still render via the people
// collection + PersonProfile layout.) Unpublished people are left out.

const PEOPLE_DIR = path.join(CONTENT_ROOT, 'people');

export interface Person {
  slug: string;
  name: string;
  role?: string;
  bio?: string;
  roles: string[];
  github?: string;
  website?: string;
  status?: string;
}

function str(v: unknown): string | undefined {
  return typeof v === 'string' && v.trim() ? v.trim() : undefined;
}

export function loadPeople(): Person[] {
  if (!fs.existsSync(PEOPLE_DIR)) return [];
  return fs
    .readdirSync(PEOPLE_DIR)
    .filter(f => f.endsWith('.md') && !f.startsWith('_') && !f.startsWith('template-'))
    .map(f => ({ file: f, data: readFrontmatter(path.join(PEOPLE_DIR, f)) }))
    .filter(({ data }) => isListed(data))
    .map(({ file, data }) => {
      const slug = str(data.slug) ?? file.replace(/\.md$/, '');
      return {
        slug,
        name: str(data.title) ?? slug,
        role: str(data.role),
        bio: str(data.description),
        roles: rolesOf(data),
        github: firstOfType(data.contact, 'github'),
        website: firstOfType(data.contact, 'website'),
        status: str(data.status),
      };
    });
}

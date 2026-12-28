import fs from 'fs';
import path from 'path';
import yaml from 'js-yaml';
import { CONTENT_ROOT } from './paths';

// The closed lists that the content repository keeps as data
// (templates/common-fields.yaml). Read once; absent or unreadable means no
// lists, and a value is then shown as written.

interface CommonFields {
  domains?: { slug?: unknown; title?: unknown }[];
}

let cache: CommonFields | null = null;

function commonFields(): CommonFields {
  if (cache) return cache;
  const file = path.join(CONTENT_ROOT, 'templates', 'common-fields.yaml');
  try {
    const parsed = yaml.load(fs.readFileSync(file, 'utf8'), { schema: yaml.JSON_SCHEMA });
    cache = parsed && typeof parsed === 'object' ? (parsed as CommonFields) : {};
  } catch {
    cache = {};
  }
  return cache;
}

function humanize(slug: string): string {
  const words = slug.replace(/-/g, ' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

// The title of a domain (a field someone works in), from its slug.
export function domainTitle(slug: string): string {
  const found = (commonFields().domains ?? []).find(d => d.slug === slug);
  return found && typeof found.title === 'string' ? found.title : humanize(slug);
}

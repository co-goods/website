// Helpers for reading frontmatter values that have a shape of their own.

export interface TypedValue {
  type: string;
  value: string;
}

// A list of { type, value } pairs, as used by `contact`, `identifiers` and
// `known_for`. Anything that is not a filled pair is left out.
export function typedValues(raw: unknown): TypedValue[] {
  if (!Array.isArray(raw)) return [];
  const out: TypedValue[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const { type, value } = item as Record<string, unknown>;
    if (typeof type !== 'string' || !type.trim() || value == null) continue;
    const v = String(value).trim();
    if (v) out.push({ type: type.trim().toLowerCase(), value: v });
  }
  return out;
}

// The first value of one type in a list of pairs, or undefined.
export function firstOfType(raw: unknown, type: string): string | undefined {
  return typedValues(raw).find(p => p.type === type)?.value;
}

export interface Contributor {
  slug: string;
  roles: string[];
}

// `contributors:` is a list of { contributor, roles }. A bare slug is read as
// a contributor with no stated role.
export function contributorsOf(fm: Record<string, unknown>): Contributor[] {
  if (!Array.isArray(fm.contributors)) return [];
  const out: Contributor[] = [];
  for (const item of fm.contributors) {
    if (typeof item === 'string' && item.trim()) {
      out.push({ slug: item.trim(), roles: [] });
    } else if (item && typeof item === 'object') {
      const { contributor, roles } = item as Record<string, unknown>;
      if (typeof contributor !== 'string' || !contributor.trim()) continue;
      out.push({
        slug: contributor.trim(),
        roles: Array.isArray(roles) ? roles.filter((r): r is string => typeof r === 'string' && !!r.trim()) : [],
      });
    }
  }
  return out;
}

// A list of plain strings; anything else in the list is left out.
export function stringList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string' && !!x.trim()).map(x => x.trim()) : [];
}

// An entry's one-line description. A glossary entry normally leaves the field
// empty: its description is then its first definition.
export function descriptionOf(fm: Record<string, unknown>): string | undefined {
  if (typeof fm.description === 'string' && fm.description.trim()) return fm.description.trim();
  const firstClass = Array.isArray(fm.classes) ? fm.classes[0] : undefined;
  const definitions = firstClass && typeof firstClass === 'object' ? (firstClass as Record<string, unknown>).definitions : undefined;
  const first = Array.isArray(definitions) ? definitions.find(d => typeof d === 'string' && d.trim()) : undefined;
  return typeof first === 'string' ? first.trim() : undefined;
}

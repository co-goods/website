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

// Whether a record or page is shown, and whether it is listed.
//
//   status: unpublished | published | archived   (visibility)
//   is_listed: false                              (reachable, but not promoted)
//   stage:  stub | draft | reviewed               (maturity; only drives the banner)
//
// - unpublished: not rendered, not listed anywhere.
// - published:   normal.
// - archived:    the page stays (no 404) with a banner; out of listings, tag
//                and topic pages, related lists, search and the sitemap.
// - is_listed: false on a published record: reachable by URL, but out of the same
//                places, and noindex.
// A missing or unknown status (including the older `active`) reads as
// published, so nothing disappears before content is migrated.

export type Status = 'unpublished' | 'published' | 'archived';

export function statusOf(fm: Record<string, unknown>): Status {
  return fm.status === 'unpublished' || fm.status === 'archived' ? fm.status : 'published';
}

// The page exists at its URL.
export function isRendered(fm: Record<string, unknown>): boolean {
  return statusOf(fm) !== 'unpublished';
}

// The record appears in navigation, listings, tag and topic pages, related
// lists, search and the sitemap, and may be indexed.
export function isListed(fm: Record<string, unknown>): boolean {
  return statusOf(fm) === 'published' && fm.is_listed !== false;
}

// Site-level configuration for the Co-Goods website.
//
// Drives which routes are reachable in production, which pages get indexed,
// and which features are toggled on. The `devMode` flag (sourced from
// NEXT_PUBLIC_DEV_MODE at build time) flips the public/private gating off so
// every route is reachable during development and on preview deploys.

// Dev-mode triggers route-gate bypass: every collection / page is reachable.
// Defaults ON during `next dev` (NODE_ENV !== 'production') so /wiki, /insights,
// /research/* etc. just work locally. In production builds (Vercel), the
// explicit env var NEXT_PUBLIC_DEV_MODE=true keeps the bypass on if set;
// otherwise the explicit toggles below decide what's reachable.
const devMode =
  process.env.NEXT_PUBLIC_DEV_MODE === 'true' ||
  process.env.NODE_ENV !== 'production';

// Collection-level toggles. When false in production, the collection's URLs
// return 404 (catch-all sees the toggle and rejects). When `devMode` is true,
// every collection is reachable regardless of these toggles.
export const enabledCollections = {
  // Top-level collections
  journal: false,
  works: false,
  wiki: false,
  insights: false,
  observations: false,
  hypotheses: false,
  glossary: false,
  people: false,
  organizations: false,
  tags: false,
  topics: false,
  pages: true,
  // Per-entity library collections (under /resources/library/)
  books: false,
  papers: false,
  publications: false,
  standards: false,
  articles: false,
  // Docs collections (under /docs/) and their sub-collections
  conventions: false,
  schemas: false,
  contributing: false,
  guides: false,
  licensing: false,
  // URL groupings - reachable when devMode or when any child is enabled.
  resources: false,
  research: false,
  docs: false,
};

// Page-level toggles for the hand-written / one-off pages.
export const enabledPages = {
  home: true,
  about: false,
  internal: true, // /_dev - always reachable; noindexed
};

// Pages that should appear in sitemap.xml and be indexable by search engines.
// Everything else is noindex,nofollow.
export const indexablePaths = new Set<string>([
  '/',
  '/resources/works/manifesto',
  '/about',
  // Add to this set only when a page is ready for public discovery.
]);

export function isCollectionEnabled(name: string): boolean {
  if (devMode) return true;
  return (enabledCollections as Record<string, boolean>)[name] === true;
}

export function isPageEnabled(name: string): boolean {
  if (devMode) return true;
  return (enabledPages as Record<string, boolean>)[name] === true;
}

export function isIndexable(path: string): boolean {
  return indexablePaths.has(path);
}

// External links, grouped by platform. Env-backed so values (e.g. a rotating
// Discord invite) change per environment without code edits; the defaults keep
// local + unset builds working. Convention: NEXT_PUBLIC_<PLATFORM>_<PURPOSE>.
// These are inlined at build (client-readable) - public URLs only, no secrets.
export const links = {
  // One key per Discord channel the site links to. Each URL comes from its env
  // var (NEXT_PUBLIC_DISCORD_<KEY>); a key with no URL yet (its channel not
  // created) falls back to the invite in resolveDiscord. The policy lives in
  // the content repo's docs/conventions/discord.md.
  discord: {
    invite:     process.env.NEXT_PUBLIC_DISCORD_INVITE      ?? 'https://discord.gg/yDTZF8Umet',
    research:   process.env.NEXT_PUBLIC_DISCORD_RESEARCH    ?? 'https://discord.com/channels/1241649853658824776/1510981288381911101',
    journal:    process.env.NEXT_PUBLIC_DISCORD_JOURNAL     ?? '',
    works:      process.env.NEXT_PUBLIC_DISCORD_WORKS       ?? '',
    glossary:   process.env.NEXT_PUBLIC_DISCORD_GLOSSARY    ?? '',
    library:    process.env.NEXT_PUBLIC_DISCORD_LIBRARY     ?? '',
    wiki:       process.env.NEXT_PUBLIC_DISCORD_WIKI        ?? '',
    docs:       process.env.NEXT_PUBLIC_DISCORD_DOCS        ?? '',
    tools:      process.env.NEXT_PUBLIC_DISCORD_TOOLS       ?? '',
    website:    process.env.NEXT_PUBLIC_DISCORD_WEBSITE     ?? '',
    github:     process.env.NEXT_PUBLIC_DISCORD_GITHUB      ?? '',
    discord:    process.env.NEXT_PUBLIC_DISCORD_DISCORD     ?? '',
    social:     process.env.NEXT_PUBLIC_DISCORD_SOCIAL      ?? '',
    events:     process.env.NEXT_PUBLIC_DISCORD_EVENTS      ?? '',
    helpWanted: process.env.NEXT_PUBLIC_DISCORD_HELP_WANTED ?? 'https://discord.com/channels/1241649853658824776/1511094479745188054',
    support:    process.env.NEXT_PUBLIC_DISCORD_SUPPORT     ?? '',
    general:    process.env.NEXT_PUBLIC_DISCORD_GENERAL     ?? '',
  } as Record<string, string>,
  github: {
    org: process.env.NEXT_PUBLIC_GITHUB_ORG ?? 'https://github.com/co-goods',
  } as Record<string, string>,
};

// Resolve a Discord reference to a URL. A full URL is used as-is; a bare key
// (e.g. "invite", "research") maps to links.discord[key]; anything missing or
// unknown falls back to the general invite, so there's always a link.
export function resolveDiscord(value?: string): string {
  if (value && /^https?:\/\//.test(value)) return value;
  if (value && links.discord[value]) return links.discord[value];
  return links.discord.invite;
}

// Resolve a GitHub reference the same way: a full URL is used as-is; a key
// (e.g. "org") maps to links.github[key]; otherwise fall back to the org.
export function resolveGithub(value?: string): string {
  if (value && /^https?:\/\//.test(value)) return value;
  if (value && links.github[value]) return links.github[value];
  return links.github.org;
}

// Per-area Discord fallback: when a record or page declares no discord: of its
// own, its URL area picks a channel. The longest matching path prefix wins, so
// /resources/glossary/x → glossary while /resources → invite.
const DISCORD_BY_AREA: Record<string, string> = {
  'research': 'research',
  'journal': 'journal',
  'resources/works': 'works',
  'resources/glossary': 'glossary',
  'resources/library': 'library',
  'resources/wiki': 'wiki',
  'docs': 'docs',
  'community': 'general',
  'community/events': 'events',
  'community/discord': 'invite',
};

export function discordKeyForArea(slug: string[]): string {
  for (let n = slug.length; n > 0; n--) {
    const key = DISCORD_BY_AREA[slug.slice(0, n).join('/')];
    if (key) return key;
  }
  return 'invite';
}

// One-line positioning statement. Canonical copy lives here; the footer reads
// it directly. The home/about hero subtitles repeat it in markdown (section
// frontmatter can't read this constant) - keep them in sync by hand.
// Placeholder phrasing, expected to evolve.
export const tagline =
  'An open-innovation initiative researching how to leverage network effects as a force for good.';

export const siteConfig = {
  devMode,
  enabledCollections,
  enabledPages,
  indexablePaths,
  links,
  tagline,
} as const;

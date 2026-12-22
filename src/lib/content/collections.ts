// Registry of content collections recognised by the catch-all router.
// Each collection declares its folder in the content repo (or website repo
// for the cross-cutting templates), the URL pattern it appears under, the
// resolver that handles its URL → file mapping, and the layout that renders
// its items. Sub-collections additionally declare their parent.
//
// Plain-page singletons (manifesto, the root CONTRIBUTING.md) are NOT
// collections - they're handled by explicit URL routing in the resolver and
// rendered via the PlainPage layout.

export type CollectionName =
  // Top-level collections under URL groupings
  | 'wiki'
  | 'glossary'
  | 'observations'
  | 'insights'
  | 'hypotheses'
  | 'works'
  // Per-entity library collections (siblings under /resources/library/)
  | 'books'
  | 'papers'
  | 'reports'
  | 'declarations'
  | 'publications'
  | 'standards'
  | 'articles'
  // Docs collections (siblings under /docs/)
  | 'conventions'
  | 'schemas'
  | 'contributing'
  | 'guides'
  | 'licensing'
  // Top-level (no enclosing URL grouping)
  | 'journal'
  | 'people'
  | 'organizations'
  | 'tags'
  | 'topics'
  // Cross-cutting (website repo)
  | 'pages';

export type ResolverKind =
  | 'bare-slug'
  | 'glossary-lettered'
  | 'works'
  | 'pages-transparent';

export interface CollectionConfig {
  name: CollectionName;
  folder: string;            // Path under the content repo, or the website repo for `pages`
  urlPrefix: string;         // URL prefix on the site (without trailing slash); empty for pages
  resolver: ResolverKind;
  layout: string;            // Layout component name (dispatched in the catch-all)
  parent?: CollectionName;   // For sub-collections of a nested collection
  label?: string;            // Display name where it differs from `name` (docs groups)
  description?: string;      // One-line summary, shown on area-overview cards
}

export const collections: Record<CollectionName, CollectionConfig> = {
  // /journal - our own writing: essays, posts and notes, one collection with a
  // `kind`. Flat folder; the date lives in frontmatter.
  journal:      { name: 'journal',      folder: 'journal',               urlPrefix: '/journal',               resolver: 'bare-slug', layout: 'JournalEntry', description: 'Essays, posts and notes: our own voice.' },

  // /resources
  // Works: the manifesto and the reports. A single file, or a report with a
  // folder per version (see works.ts).
  works:        { name: 'works',        folder: 'resources/works',       urlPrefix: '/resources/works',       resolver: 'works',     layout: 'WorkDetail', description: 'Our own heavy pieces: the manifesto and the reports.' },
  wiki:         { name: 'wiki',         folder: 'resources/wiki',        urlPrefix: '/resources/wiki',        resolver: 'bare-slug', layout: 'WikiArticle' },
  glossary:     { name: 'glossary',     folder: 'resources/glossary',    urlPrefix: '/resources/glossary',    resolver: 'glossary-lettered', layout: 'GlossaryTerm' },

  // /resources/library - per-entity sibling collections
  books:        { name: 'books',        folder: 'resources/library/books',        urlPrefix: '/resources/library/books',        resolver: 'bare-slug', layout: 'LibraryEntry' },
  papers:       { name: 'papers',       folder: 'resources/library/papers',       urlPrefix: '/resources/library/papers',       resolver: 'bare-slug', layout: 'LibraryEntry' },
  // Documents an organisation issued itself (reports, white papers, working
  // papers, guidelines) by others. Our own reports are works.
  reports:      { name: 'reports',      folder: 'resources/library/reports',      urlPrefix: '/resources/library/reports',      resolver: 'bare-slug', layout: 'LibraryEntry' },
  publications: { name: 'publications', folder: 'resources/library/publications', urlPrefix: '/resources/library/publications', resolver: 'bare-slug', layout: 'LibraryEntry' },
  standards:    { name: 'standards',    folder: 'resources/library/standards',    urlPrefix: '/resources/library/standards',    resolver: 'bare-slug', layout: 'LibraryEntry' },
  articles:     { name: 'articles',     folder: 'resources/library/articles',     urlPrefix: '/resources/library/articles',     resolver: 'bare-slug', layout: 'LibraryEntry' },

  // Texts that declare a position (manifestos, declarations, charters, open
  // letters) by others. Our own manifesto is a work, listed here too.
  declarations: { name: 'declarations', folder: 'resources/library/declarations', urlPrefix: '/resources/library/declarations', resolver: 'bare-slug', layout: 'LibraryEntry' },

  // /research
  observations: { name: 'observations', folder: 'research/observations', urlPrefix: '/research/observations', resolver: 'bare-slug', layout: 'ObservationDetail' },
  insights:     { name: 'insights',     folder: 'research/insights',     urlPrefix: '/research/insights',     resolver: 'bare-slug', layout: 'InsightDetail' },
  hypotheses:   { name: 'hypotheses',   folder: 'research/hypotheses',   urlPrefix: '/research/hypotheses',   resolver: 'bare-slug', layout: 'HypothesisDetail' },

  // /docs - top-level docs collections. (Nested sub-collections are supported
  // by the model + layout, but none exist yet; declare them here only once
  // real nested content lands, and avoid colliding a sub-collection URL with a
  // flat doc slug - e.g. a `conventions/frontmatter` sub-collection would
  // shadow the flat `frontmatter` doc.)
  // Registry order is the docs sidebar order: contribute, guides, conventions,
  // reference, licensing. `label` names the group where it differs from the
  // collection name.
  contributing: { name: 'contributing', folder: 'docs/contributing', urlPrefix: '/docs/contributing', resolver: 'bare-slug', layout: 'ArticleLayout', label: 'Contribute', description: 'Where to start: what you can bring, and who asks for it.' },
  guides:       { name: 'guides',       folder: 'docs/guides',       urlPrefix: '/docs/guides',       resolver: 'bare-slug', layout: 'ArticleLayout', description: 'How to do a task: add a glossary entry or a library entry, write a wiki article, review a record.' },
  conventions:  { name: 'conventions',  folder: 'docs/conventions',  urlPrefix: '/docs/conventions',  resolver: 'bare-slug', layout: 'ArticleLayout', description: 'The rules every record follows: writing, style, links, frontmatter, naming.' },
  schemas:      { name: 'schemas',      folder: 'docs/schemas',      urlPrefix: '/docs/schemas',      resolver: 'bare-slug', layout: 'ArticleLayout', label: 'Reference', description: 'The fields of each collection.' },
  licensing:    { name: 'licensing',    folder: 'docs/licensing',    urlPrefix: '/docs/licensing',    resolver: 'bare-slug', layout: 'ArticleLayout', label: 'Licensing and rights', description: 'How content is licensed and what contributors agree to.' },

  // Top-level (no enclosing URL grouping)
  people:        { name: 'people',        folder: 'people',        urlPrefix: '/people',        resolver: 'bare-slug',      layout: 'PersonProfile' },
  organizations: { name: 'organizations', folder: 'organizations', urlPrefix: '/organizations', resolver: 'bare-slug',      layout: 'OrganizationProfile' },
  tags:          { name: 'tags',          folder: 'tags',          urlPrefix: '/tags',          resolver: 'bare-slug',      layout: 'ArticleLayout' },
  topics:        { name: 'topics',        folder: '',              urlPrefix: '/topics',        resolver: 'bare-slug',      layout: 'ArticleLayout' },

  // Composed pages - live in the website repo's `site-pages/` folder (not
  // `pages/`, which Next.js reserves for its Pages Router), routed transparently.
  pages:         { name: 'pages',         folder: 'site-pages',       urlPrefix: '',               resolver: 'pages-transparent', layout: 'ComposedPage' },
};

export function getCollection(name: string): CollectionConfig | null {
  if (name in collections) {
    return collections[name as CollectionName];
  }
  return null;
}

// Reverse lookup: given a URL prefix, find the collection. Used by the
// resolver to map incoming URL segments to collection configs.
export function getCollectionByUrlPrefix(urlPrefix: string): CollectionConfig | null {
  for (const cfg of Object.values(collections)) {
    if (cfg.urlPrefix === urlPrefix) return cfg;
  }
  return null;
}

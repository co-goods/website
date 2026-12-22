import Link from 'next/link';
import { TocEntry } from '@/lib/markdown';
import ArticleShell from './ArticleShell';
import type { OverlaySlots } from '@/lib/overlays';
import { DraftBanner, ExampleBanner, PeopleList, RelevanceSection, TagList } from './atoms';
import { libraryWorksByAuthor, libraryWorksByPublisher } from '@/lib/content/refs';

interface OrganizationProfileProps {
  segments: string[];
  frontmatter: Record<string, unknown>;
  html: string;
  toc: TocEntry[];
  overlay?: OverlaySlots | null;
  editUrl?: string;
  discord?: string;
  relevanceHtml?: string;
}

// Role words are kept as written in the record; only the common ones get a
// nicer label. New roles are added to records when needed, none up front.
const ROLE_LABELS: Record<string, string> = {
  publisher: 'Publisher',
  author: 'Author',
};

function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role.charAt(0).toUpperCase() + role.slice(1).replace(/-/g, ' ');
}

export default function OrganizationProfile({ segments, frontmatter, html, toc, overlay, editUrl, discord, relevanceHtml }: OrganizationProfileProps) {
  const slug = segments[segments.length - 1] || '';
  const name =
    (typeof frontmatter.name === 'string' && frontmatter.name) ||
    (typeof frontmatter.title === 'string' && frontmatter.title) ||
    slug ||
    'Organisation';

  const roles = Array.isArray(frontmatter.roles)
    ? frontmatter.roles.filter((r): r is string => typeof r === 'string' && !!r)
    : [];
  const aliases = Array.isArray(frontmatter.aliases)
    ? frontmatter.aliases.filter((a): a is string => typeof a === 'string' && !!a)
    : [];
  const description = typeof frontmatter.description === 'string' ? frontmatter.description : null;
  const location = typeof frontmatter.location === 'string' && frontmatter.location ? frontmatter.location : null;
  const founded = frontmatter.founded != null && String(frontmatter.founded).trim() ? String(frontmatter.founded) : null;
  const website = typeof frontmatter.website === 'string' && frontmatter.website ? frontmatter.website : null;

  // Works in the library that name this organisation as their publisher.
  const published = roles.includes('publisher') ? libraryWorksByPublisher(slug) : [];
  // Works in the library that credit this organisation as their author.
  const authored = libraryWorksByAuthor(slug);

  return (
    <ArticleShell collection="organizations" segments={segments} toc={toc} overlay={overlay} editUrl={editUrl} discord={discord}
      header={
        <>
          <div className="not-prose mb-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs uppercase tracking-wide text-gray-500">
            <span>Organisation</span>
            {roles.map((r) => (
              <span key={r} className="inline-block rounded border border-gray-300 bg-gray-50 px-2 py-0.5 text-xs font-medium normal-case tracking-normal text-gray-700">
                {roleLabel(r)}
              </span>
            ))}
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-1">{name as string}</h1>
          {(location || founded) && (
            <p className="not-prose text-gray-600 mb-4">
              {[location, founded && `Founded ${founded}`].filter(Boolean).join(' · ')}
            </p>
          )}
          {aliases.length > 0 && (
            <p className="not-prose text-sm text-gray-500 italic mb-4">
              Also known as: {aliases.join(', ')}
            </p>
          )}
          <ExampleBanner example={frontmatter.example} />
          <DraftBanner stage={frontmatter.stage} status={frontmatter.status} />
          {description && <p className="not-prose text-lg text-gray-700 mb-6">{description}</p>}

          {website && (
            <div className="not-prose my-3 flex flex-wrap items-baseline gap-x-3 text-sm">
              <span className="text-xs uppercase tracking-wide text-gray-500">Website</span>
              <a href={website} target="_blank" rel="noopener noreferrer" className="text-indigo-700 hover:underline">
                {website.replace(/^https?:\/\//, '').replace(/\/$/, '')}
              </a>
            </div>
          )}

          <PeopleList label="People" slugs={frontmatter.people} />
          <TagList tags={frontmatter.tags} />

          {authored.length > 0 && (
            <section className="not-prose mt-8">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">
                Author of, in the library
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-gray-800">
                {authored.map((w) => (
                  <li key={w.url}>
                    <Link href={w.url} className="text-indigo-700 hover:underline">{w.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {published.length > 0 && (
            <section className="not-prose mt-8">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">
                Published in the library
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-gray-800">
                {published.map((w) => (
                  <li key={w.url}>
                    <Link href={w.url} className="text-indigo-700 hover:underline">{w.label}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      }
    >
      {html.trim() && (
        <div className="prose prose-slate max-w-none mt-8" dangerouslySetInnerHTML={{ __html: html }} />
      )}
      <RelevanceSection html={relevanceHtml} />
    </ArticleShell>
  );
}

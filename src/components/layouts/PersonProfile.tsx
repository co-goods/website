import { TocEntry } from '@/lib/markdown';
import ArticleShell from './ArticleShell';
import type { OverlaySlots } from '@/lib/overlays';
import { DraftBanner, ExampleBanner, LibraryWorksSection, RelevanceSection, TagList } from './atoms';
import { siteConfig } from '@/site.config';
import Link from 'next/link';
import { allRolesOf, ROLE_LABELS } from '@/lib/content/roles';
import { stringList, typedValues } from '@/lib/content/fields';
import { domainTitle } from '@/lib/content/model';
import { contributionsOf } from '@/lib/content/derived';
import { resolveRef, ResolvedRef } from '@/lib/content/refs';

interface PersonProfileProps {
  segments: string[];
  frontmatter: Record<string, unknown>;
  html: string;
  toc: TocEntry[];
  overlay?: OverlaySlots | null;
  editUrl?: string;
  discord?: string;
  relevanceHtml?: string;
}

const ROLE_STYLES: Record<string, string> = {
  'team-member': 'bg-indigo-50 text-indigo-700 border-indigo-200',
  author: 'bg-gray-100 text-gray-700 border-gray-300',
};

function RoleBadge({ role }: { role: string }) {
  const label = ROLE_LABELS[role] ?? role.charAt(0).toUpperCase() + role.slice(1).replace(/-/g, ' ');
  return (
    <span className={`not-prose inline-block rounded border px-2 py-0.5 text-xs font-medium ${ROLE_STYLES[role] ?? 'bg-gray-50 text-gray-600 border-gray-200'}`}>
      {label}
    </span>
  );
}

interface Affiliation {
  ref: ResolvedRef;
  role?: string;
  years?: string;
}

// `affiliations:` is a list of { organization, role, since, until }.
function affiliationsOf(frontmatter: Record<string, unknown>): Affiliation[] {
  if (!Array.isArray(frontmatter.affiliations)) return [];
  const out: Affiliation[] = [];
  for (const item of frontmatter.affiliations) {
    if (!item || typeof item !== 'object') continue;
    const { organization, role, since, until } = item as Record<string, unknown>;
    if (typeof organization !== 'string' || !organization.trim()) continue;
    const from = since != null && String(since).trim() ? String(since).trim() : null;
    const to = until != null && String(until).trim() ? String(until).trim() : null;
    const years = from && to ? `${from} to ${to}` : from ? `since ${from}` : to ? `until ${to}` : undefined;
    out.push({
      ref: resolveRef('organizations', organization.trim()),
      role: typeof role === 'string' && role.trim() ? role.trim() : undefined,
      years,
    });
  }
  return out;
}

function ContactLinks({ frontmatter }: { frontmatter: Record<string, unknown> }) {
  const items: { label: string; href: string }[] = [];
  // `contact:` is a list of { type, value } pairs, shown in the order written.
  for (const { type, value } of typedValues(frontmatter.contact)) {
    if (type === 'website') items.push({ label: 'Website', href: value });
    else if (type === 'github') items.push({ label: 'GitHub', href: value.startsWith('http') ? value : `https://github.com/${value}` });
    else if (type === 'orcid' && /^[0-9-]+$/.test(value)) items.push({ label: 'ORCID', href: `https://orcid.org/${value}` });
    else if (type === 'email') items.push({ label: 'Email', href: `mailto:${value}` });
  }

  if (!items.length) return null;
  return (
    <div className="not-prose my-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
      <span className="text-xs uppercase tracking-wide text-gray-500">Contact</span>
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {items.map((i) => (
          <li key={i.label}>
            <a
              href={i.href}
              className="text-indigo-700 hover:underline"
              target={i.href.startsWith('mailto:') ? undefined : '_blank'}
              rel={i.href.startsWith('mailto:') ? undefined : 'noopener noreferrer'}
            >
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function PersonProfile({ segments, frontmatter, html, toc, overlay, editUrl, discord, relevanceHtml }: PersonProfileProps) {
  const name =
    (typeof frontmatter.title === 'string' && frontmatter.title) ||
    segments[segments.length - 1] ||
    'Person';

  const slug = segments[segments.length - 1] || '';
  const roles = allRolesOf(frontmatter, slug);
  // An entry in the earlier shape names one institution as text.
  const institution = typeof frontmatter.institution === 'string' ? frontmatter.institution : null;
  const affiliations = affiliationsOf(frontmatter);
  const domains = stringList(frontmatter.domains);
  const knownFor = typedValues(frontmatter.known_for);
  const contributions = contributionsOf(slug);
  const bio = typeof frontmatter.description === 'string' ? frontmatter.description : null;
  const expertise = Array.isArray(frontmatter.expertise) ? frontmatter.expertise : [];
  const aliases = Array.isArray(frontmatter.aliases) ? frontmatter.aliases.filter((a) => typeof a === 'string' && a) : [];

  return (
    <ArticleShell entry={frontmatter} collection="people" segments={segments} toc={toc} overlay={overlay} editUrl={editUrl} discord={discord}
      header={
        <>
          <div className="not-prose mb-3 flex flex-wrap items-center gap-x-3 text-xs uppercase tracking-wide text-gray-500">
            <span>Person</span>
            {roles.map(r => (
              <span key={r} className="flex items-center gap-x-3">
                <span>·</span>
                <RoleBadge role={r} />
              </span>
            ))}
          </div>
          <h1 className="text-4xl font-bold text-gray-900 mb-1">{name as string}</h1>
          {institution && (
            <p className="not-prose text-gray-600 mb-4">{institution}</p>
          )}
          {affiliations.length > 0 && (
            <ul className="not-prose text-gray-600 mb-4 space-y-0.5">
              {affiliations.map((a, i) => (
                <li key={i}>
                  {a.role && <span>{a.role}, </span>}
                  {a.ref.exists ? (
                    <Link href={a.ref.url} className="text-indigo-700 hover:underline">{a.ref.label}</Link>
                  ) : (
                    a.ref.label
                  )}
                  {a.years && <span className="text-gray-500"> ({a.years})</span>}
                </li>
              ))}
            </ul>
          )}
          {aliases.length > 0 && (
            <p className="not-prose text-sm text-gray-500 italic mb-4">
              Also known as: {aliases.join(', ')}
            </p>
          )}
          <ExampleBanner example={frontmatter.is_example} />
          <DraftBanner stage={frontmatter.stage} status={frontmatter.status} />
          {bio && <p className="not-prose text-lg text-gray-700 mb-6">{bio}</p>}

          <ContactLinks frontmatter={frontmatter} />

          {expertise.length > 0 && (
            <div className="not-prose my-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <span className="text-xs uppercase tracking-wide text-gray-500">Expertise</span>
              <ul className="flex flex-wrap gap-2">
                {expertise.map((e, i) => (
                  <li key={i} className="inline-block rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
                    {String(e)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {domains.length > 0 && (
            <div className="not-prose my-3 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
              <span className="text-xs uppercase tracking-wide text-gray-500">Domains</span>
              <ul className="flex flex-wrap gap-2">
                {domains.map((d) => (
                  <li key={d} className="inline-block rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
                    {domainTitle(d)}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <TagList tags={frontmatter.tags} />

          {/* Found from the library items that name this person, not from a list kept
              on the person's own record. */}
          <LibraryWorksSection slug={segments[segments.length - 1] || ''} />

          {knownFor.length > 0 && (
            <section className="mt-8">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">
                Known for
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-gray-800">
                {knownFor.map((k, i) => {
                  // An entry of ours by its slug, or plain text.
                  const ref = k.type === 'entry' ? resolveRef('library', k.value) : null;
                  return (
                    <li key={i}>
                      {ref?.exists ? (
                        <Link href={ref.url} className="text-indigo-700 hover:underline">{ref.label}</Link>
                      ) : (
                        k.value
                      )}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {/* Found from the entries that name this person as editor, contributor
              or author. */}
          {contributions.length > 0 && (
            <section className="not-prose mt-8">
              <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">
                Contributions
              </h2>
              <ul className="list-disc pl-5 space-y-1 text-gray-800">
                {contributions.map((c) => (
                  <li key={c.url}>
                    <Link href={c.url} className="text-indigo-700 hover:underline">{c.title}</Link>
                    <span className="ml-2 text-sm text-gray-500">{c.roles.join(', ')}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {roles.includes('author') && !roles.includes('team-member') && (
            <ClaimProfileCTA name={name as string} />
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

function ClaimProfileCTA({ name }: { name: string }) {
  return (
    <aside className="not-prose mt-10 rounded-lg border border-indigo-200 bg-indigo-50 p-6">
      <h2 className="text-sm font-semibold text-indigo-900 uppercase tracking-wide mb-2">
        Is this you?
      </h2>
      <p className="text-gray-800">
        Co-Goods has referenced {name}&rsquo;s work. If you&rsquo;d like to be
        involved - as advisor, collaborator, or to claim this profile - we&rsquo;d
        love to hear from you. Open an issue or say hi on Discord.
      </p>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        <a
          href="https://github.com/co-goods/content/issues/new"
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md bg-indigo-600 px-3 py-1.5 text-white hover:bg-indigo-500"
        >
          Open an issue on GitHub
        </a>
        <a
          href={siteConfig.links.discord.invite}
          target="_blank"
          rel="noopener noreferrer"
          className="rounded-md border border-indigo-300 px-3 py-1.5 text-indigo-700 hover:bg-indigo-100"
        >
          Join us on Discord
        </a>
      </div>
    </aside>
  );
}

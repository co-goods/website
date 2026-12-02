import Link from 'next/link';
import { resolveDiscord } from '@/site.config';
import { WANTED_COPY, humanizeSlug, type Wanted } from '@/lib/content/wanted';
import { Breadcrumb } from './atoms';

// A record that is linked to but not written yet. Missing links are part of
// how the community works: the page says what is wanted, where it is needed,
// and how to ask for it (or offer to write it) on Discord.
export default function WantedPage({ wanted, segments }: { wanted: Wanted; segments: string[] }) {
  const copy = WANTED_COPY[wanted.collection]!;
  const title = humanizeSlug(wanted.slug);
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-12">
      <Breadcrumb segments={segments} />
      <div className="not-prose mb-3 text-xs uppercase tracking-wide text-gray-500">Wanted</div>
      <h1 className="text-4xl font-bold text-gray-900 mb-4">{title}</h1>
      <div className="mb-6 rounded border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
        <span className="font-semibold">Not written yet.</span>{' '}
        This {copy.noun} is linked to from the pages below but does not exist yet.
        {copy.note && <> {copy.note}</>}
      </div>

      {wanted.linkedFrom.length > 0 && (
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-gray-900 uppercase tracking-wide mb-2">
            Linked from
          </h2>
          <ul className="list-disc pl-5 space-y-1 text-gray-800">
            {wanted.linkedFrom.map(l => (
              <li key={l.url}>
                <Link href={l.url} className="text-indigo-700 hover:underline">{l.title}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <aside className="not-prose rounded-lg border border-indigo-200 bg-indigo-50 p-6">
        <h2 className="text-sm font-semibold text-indigo-900 uppercase tracking-wide mb-2">
          Want to see it written?
        </h2>
        <p className="text-gray-800">
          Ask for it on Discord, or offer to write it. The editors decide which
          wanted records come next.
        </p>
        <div className="mt-4">
          <a
            href={resolveDiscord(copy.channel)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex rounded-md bg-indigo-600 px-3 py-1.5 text-sm text-white hover:bg-indigo-500"
          >
            Request it on Discord
          </a>
        </div>
      </aside>
    </div>
  );
}

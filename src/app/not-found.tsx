import Link from 'next/link';
import { resolveDiscord } from '@/site.config';
import NotFoundSearch from '@/components/NotFoundSearch';

// A URL with nothing behind it: not a record, not a wanted record, not the old
// URL of a renamed one. Offer search, and a way to tell us about a broken link.
export default function NotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 py-16">
      <div className="not-prose mb-3 text-xs uppercase tracking-wide text-gray-500">Page not found</div>
      <h1 className="text-4xl font-bold text-gray-900 mb-4">Nothing here</h1>
      <p className="text-lg text-gray-700 mb-8">
        This page does not exist, or it has moved. Search for what you were looking for,
        or start from the <Link href="/" className="text-indigo-700 hover:underline">home page</Link>.
      </p>
      <div className="mb-10 rounded-lg border border-gray-200">
        <NotFoundSearch />
      </div>
      <p className="text-sm text-gray-600">
        Followed a link that should work?{' '}
        <a
          href={resolveDiscord('support')}
          target="_blank"
          rel="noopener noreferrer"
          className="text-indigo-700 hover:underline"
        >
          Tell us on Discord
        </a>{' '}
        and we will fix it.
      </p>
    </div>
  );
}

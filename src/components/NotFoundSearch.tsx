'use client';

import SearchField from '@/components/chrome/SearchField';

// The site search, inline on the 404 page (it has nothing to close).
export default function NotFoundSearch() {
  return <SearchField onClose={() => {}} />;
}

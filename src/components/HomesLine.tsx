// Every item has two homes: its page on the website and its file in the content
// repository. The Discord bot names the same pair when it lists an item.

const SITE = 'cogoods.org';

export default function HomesLine({ path, editUrl }: { path: string; editUrl?: string }) {
  if (!editUrl) return null;
  // The edit link points into GitHub's web editor; the file's own page is the
  // same URL with /blob/ in place of /edit/.
  const fileUrl = editUrl.replace('/edit/', '/blob/');
  const file = fileUrl.split('/blob/')[1]?.split('/').slice(1).join('/') ?? '';
  return (
    <p className="not-prose mt-10 flex flex-wrap items-baseline gap-x-2 gap-y-1 text-xs text-gray-500">
      <span className="uppercase tracking-wide">Homes</span>
      <span className="text-gray-300">[</span>
      <a href={path} className="hover:text-indigo-700 hover:underline">website: {SITE}{path}</a>
      <span className="text-gray-300">|</span>
      <a href={fileUrl} target="_blank" rel="noopener noreferrer" className="hover:text-indigo-700 hover:underline">
        GitHub: content/{file}
      </a>
      <span className="text-gray-300">]</span>
    </p>
  );
}

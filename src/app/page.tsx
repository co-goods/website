import path from 'path';
import { readMarkdownFile } from '@/lib/content/reader.mjs';
import { renderPageSections } from '@/lib/renderSections';
import { SectionRenderer } from '@/components/sections/SectionRenderer';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/' },
};

// Composed pages live in the website repo (not the content submodule).
const HOME_PATH = path.join(process.cwd(), 'site-pages', 'home.md');

export default async function HomePage() {
  const sections = await renderPageSections(readMarkdownFile(HOME_PATH).body);
  return <SectionRenderer sections={sections} />;
}

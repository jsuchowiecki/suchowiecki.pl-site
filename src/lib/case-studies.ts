import type { MarkdownHeading } from 'astro';
import { getCollection, type CollectionEntry } from 'astro:content';

export const REQUIRED_SECTIONS = ['Problem', 'Decision', 'Result', 'What I would change'] as const;

type PublishFlags = Pick<
  CollectionEntry<'caseStudies'>['data'],
  'draft' | 'confidentialityReviewed'
>;

export const isPublishable = ({ draft, confidentialityReviewed }: PublishFlags): boolean =>
  !draft && confidentialityReviewed;

/** Drafts are visible in `astro dev` only. The template is never listed. */
export async function getVisibleCaseStudies(): Promise<CollectionEntry<'caseStudies'>[]> {
  const entries = await getCollection(
    'caseStudies',
    ({ id, data }) => id !== 'template' && (import.meta.env.DEV || isPublishable(data)),
  );
  // Newest first. Case studies of the same day are listed by file name.
  return entries.sort(
    (a, b) => b.data.published.getTime() - a.data.published.getTime() || a.id.localeCompare(b.id),
  );
}

/** Fails the build when a publishable case study lacks a section or reorders them. */
export function assertRequiredSections(id: string, headings: MarkdownHeading[]): void {
  const found = headings.filter(({ depth }) => depth === 2).map(({ text }) => text);
  if (found.join('|') !== REQUIRED_SECTIONS.join('|')) {
    throw new Error(
      `Case study "${id}" must have these level 2 headings in order: ` +
        `${REQUIRED_SECTIONS.join(', ')}. Found: ${found.join(', ') || 'none'}.`,
    );
  }
}

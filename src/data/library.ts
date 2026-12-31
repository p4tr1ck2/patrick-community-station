export type LibrarySectionSlug = 'department-manual' | 'training-education' | 'references';

export interface LibrarySection {
  slug: LibrarySectionSlug;
  name: string;
  en: string;
}

export const LIBRARY_SECTIONS: LibrarySection[] = [
  { slug: 'department-manual', name: '部门手册', en: 'Department Manual' },
  { slug: 'training-education', name: '训练与教育', en: 'Training & Education' },
  { slug: 'references', name: '参考资料', en: 'References' },
];

export const DEFAULT_SECTION: LibrarySectionSlug = 'references';

export function getSection(slug?: string): LibrarySection {
  return LIBRARY_SECTIONS.find((s) => s.slug === slug) ?? LIBRARY_SECTIONS[LIBRARY_SECTIONS.length - 1];
}

export function sectionUrl(slug: string): string {
  return `/materials/sections/${slug}/`;
}

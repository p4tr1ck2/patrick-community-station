export type LibrarySectionSlug =
  | 'department-manual'
  | 'training-education'
  | 'law-enforcement'
  | 'investigation-justice'
  | 'oversight-complaints'
  | 'specialized-units'
  | 'admin-organization'
  | 'forms-data'
  | 'reference-translation'
  | 'references';

export interface LibrarySection {
  slug: LibrarySectionSlug;
  name: string;
}

export const LIBRARY_SECTIONS: LibrarySection[] = [
  { slug: 'department-manual', name: '部门手册' },
  { slug: 'training-education', name: '训练与教育' },
  { slug: 'law-enforcement', name: '执法行动' },
  { slug: 'investigation-justice', name: '调查与司法' },
  { slug: 'oversight-complaints', name: '监督与投诉' },
  { slug: 'specialized-units', name: '专业单位' },
  { slug: 'admin-organization', name: '行政与组织' },
  { slug: 'forms-data', name: '表格与数据' },
  { slug: 'reference-translation', name: '参考与翻译' },
  { slug: 'references', name: '参考资料' },
];

export const DEFAULT_SECTION: LibrarySectionSlug = 'references';

/** 分类显示顺序（与 Obsidian 资料库一致）；未列出的分类按中文排序 */
export const CATEGORY_ORDER: Partial<Record<LibrarySectionSlug, string[]>> = {
  'department-manual': ['2026 Q2', '2026 Q1', '2025 Q3', '2024 Q3', '历史版本'],
  'training-education': ['FTSU', '警校课程', '继续教育', '晋升考试'],
  'law-enforcement': ['交通与车辆', '巡逻与拦停', '逮捕、搜查与令状', '使用武力与战术'],
  'investigation-justice': ['警探行动', '特殊犯罪', '证据与财物', '辨认与访谈'],
  'oversight-complaints': ['内务与投诉'],
  'specialized-units': ['SWAT与Metro', 'K9', '航空与海事', '通信与无线电', '应急行动'],
  'admin-organization': ['组织架构', '制服装备', '人事', '行政制度'],
  'forms-data': ['表格', '地图与数据'],
  'reference-translation': ['外部参考', '其他'],
};

export function sortCategories<T extends { name: string }>(sectionSlug: string, list: T[]): T[] {
  const order = CATEGORY_ORDER[sectionSlug as LibrarySectionSlug] ?? [];
  return [...list].sort((a, b) => {
    const ia = order.indexOf(a.name);
    const ib = order.indexOf(b.name);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return a.name.localeCompare(b.name, 'zh-Hans-CN');
  });
}

export function getSection(slug?: string): LibrarySection {
  return LIBRARY_SECTIONS.find((s) => s.slug === slug) ?? LIBRARY_SECTIONS[LIBRARY_SECTIONS.length - 1];
}

export function sectionUrl(slug: string): string {
  return `/materials/sections/${slug}/`;
}

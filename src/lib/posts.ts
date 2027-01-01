import { getCollection, type CollectionEntry } from 'astro:content';

export type NoteEntry = CollectionEntry<'notes'>;
export type TranslationEntry = CollectionEntry<'translations'>;
export type MaterialEntry = CollectionEntry<'materials'>;
export type PostKind = 'note' | 'translation' | 'material';

export interface PostItem {
  kind: PostKind;
  id: string;
  title: string;
  date: Date;
  /** 收录到站点的日期（资料类可用，用于“最新收录”排序） */
  added?: Date;
  updated?: Date;
  summary: string;
  tags: string[];
  featured: boolean;
  url: string;
  entry: NoteEntry | TranslationEntry | MaterialEntry;
  /** 笔记阅读时长（分钟） */
  readingMinutes?: number;
  /** 译文 / 资料可能带 PDF */
  pdf?: string;
  pdfPages?: number;
  /** 静态封面图 */
  cover?: string;
  originalTitle?: string;
  originalAuthor?: string;
  language?: string;
  /** 仅资料有值 */
  materialType?: 'repost' | 'reference' | 'original';
  source?: string;
  externalUrl?: string;
  section?: string;
  category?: string;
  subcategory?: string;
}

const isPublished = (data: { draft?: boolean }) => import.meta.env.DEV || !data.draft;

function toNote(entry: NoteEntry): PostItem {
  return {
    kind: 'note',
    id: entry.id,
    title: entry.data.title,
    date: entry.data.date,
    updated: entry.data.updated,
    summary: entry.data.summary,
    tags: entry.data.tags,
    featured: entry.data.featured,
    url: `/notes/${entry.id}/`,
    entry,
    readingMinutes: estimateReadingMinutes(entry.body ?? ''),
  };
}

function toTranslation(entry: TranslationEntry): PostItem {
  return {
    kind: 'translation',
    id: entry.id,
    title: entry.data.title,
    date: entry.data.date,
    updated: entry.data.updated,
    summary: entry.data.summary,
    tags: entry.data.tags,
    featured: entry.data.featured,
    url: `/translations/${entry.id}/`,
    entry,
    pdf: entry.data.pdf,
    pdfPages: entry.data.pdfPages,
    cover: entry.data.cover,
    originalTitle: entry.data.originalTitle,
    originalAuthor: entry.data.originalAuthor,
    language: entry.data.language,
  };
}

function toMaterial(entry: MaterialEntry): PostItem {
  return {
    kind: 'material',
    id: entry.id,
    title: entry.data.title,
    date: entry.data.date,
    added: entry.data.added,
    updated: entry.data.updated,
    summary: entry.data.summary,
    tags: entry.data.tags,
    featured: false,
    url: `/materials/${entry.id}/`,
    entry,
    pdf: entry.data.pdf,
    pdfPages: entry.data.pdfPages,
    originalAuthor: entry.data.author,
    materialType: entry.data.materialType,
    source: entry.data.source,
    externalUrl: entry.data.externalUrl,
    section: entry.data.section ?? 'references',
    category: entry.data.category,
    subcategory: entry.data.subcategory,
  };
}

/** 列表排序时间：优先使用收录时间，其次文档日期 */
export function sortTime(post: PostItem): number {
  return (post.added ?? post.date).getTime();
}

function compareByAdded(a: PostItem, b: PostItem): number {
  return (
    sortTime(b) - sortTime(a) ||
    b.date.getTime() - a.date.getTime() ||
    a.title.localeCompare(b.title, 'zh-Hans-CN', { numeric: true })
  );
}

export async function getMaterials(): Promise<PostItem[]> {
  const entries = await getCollection('materials', ({ data }) => isPublished(data));
  return entries.map(toMaterial).sort(compareByAdded);
}

export async function getNotes(): Promise<PostItem[]> {
  const entries = await getCollection('notes', ({ data }) => isPublished(data));
  return entries.map(toNote).sort((a, b) => b.date.getTime() - a.date.getTime());
}

export async function getTranslations(): Promise<PostItem[]> {
  const entries = await getCollection('translations', ({ data }) => isPublished(data));
  return entries.map(toTranslation).sort((a, b) => b.date.getTime() - a.date.getTime());
}

/** 所有已发布内容，按收录时间 / 日期倒序 */
export async function getAllPosts(): Promise<PostItem[]> {
  const [notes, translations, materials] = await Promise.all([getNotes(), getTranslations(), getMaterials()]);
  return [...notes, ...translations, ...materials].sort(compareByAdded);
}

export function estimateReadingMinutes(markdown: string): number {
  const text = markdown
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`[^`]*`/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_\-~|]/g, ' ');
  const cjk = (text.match(/[\u3400-\u9fff\uf900-\ufaff]/g) ?? []).length;
  const words = (text.replace(/[\u3400-\u9fff\uf900-\ufaff]/g, ' ').match(/[A-Za-z0-9]+/g) ?? []).length;
  return Math.max(1, Math.round(cjk / 380 + words / 220));
}

const pad = (n: number) => String(n).padStart(2, '0');

/** 2026-12-24 */
export function formatDateShort(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** 2026年12月24日 */
export function formatDateLong(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日`;
}

/** 12 月 24 日 */
export function formatMonthDay(date: Date): string {
  return `${date.getMonth() + 1} 月 ${date.getDate()} 日`;
}

export function materialTypeLabel(type?: 'repost' | 'reference' | 'original'): string {
  if (type === 'repost') return '转载';
  if (type === 'original') return '原文';
  return '资料';
}

export function kindLabel(kind: PostKind, materialType?: 'repost' | 'reference' | 'original'): string {
  if (kind === 'translation') return '译文';
  if (kind === 'material') return materialTypeLabel(materialType);
  return '笔记';
}

export function tagUrl(tag: string): string {
  return `/tags/${encodeURIComponent(tag)}/`;
}

export interface TagCount {
  name: string;
  count: number;
}

export function collectTags(posts: PostItem[]): TagCount[] {
  const map = new Map<string, number>();
  for (const post of posts) {
    for (const tag of post.tags) map.set(tag, (map.get(tag) ?? 0) + 1);
  }
  return [...map.entries()]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'zh-Hans-CN'));
}

export function groupByYear(posts: PostItem[]): { year: number; posts: PostItem[] }[] {
  const map = new Map<number, PostItem[]>();
  for (const post of posts) {
    const year = post.date.getFullYear();
    if (!map.has(year)) map.set(year, []);
    map.get(year)!.push(post);
  }
  return [...map.entries()]
    .map(([year, list]) => ({ year, posts: list }))
    .sort((a, b) => b.year - a.year);
}

/** 获取相邻文章（按日期倒序列表中的前后项） */
export function getNeighbors(posts: PostItem[], currentUrl: string): { prev?: PostItem; next?: PostItem } {
  const index = posts.findIndex((p) => p.url === currentUrl);
  if (index === -1) return {};
  return {
    prev: posts[index - 1],
    next: posts[index + 1],
  };
}

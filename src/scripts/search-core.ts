export interface SearchItem {
  title: string;
  summary: string;
  tags: string[];
  kind: 'note' | 'translation' | 'material';
  kindLabel: string;
  url: string;
  date: string;
  extra: string;
}

export interface SearchResult {
  items: SearchItem[];
  total: number;
  terms: string[];
}

let indexPromise: Promise<SearchItem[]> | null = null;

export function loadSearchIndex(): Promise<SearchItem[]> {
  if (!indexPromise) {
    indexPromise = fetch('/search-index.json')
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json() as Promise<SearchItem[]>;
      })
      .catch((error) => {
        indexPromise = null;
        throw error;
      });
  }
  return indexPromise;
}

export function splitTerms(query: string): string[] {
  return query
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function haystack(item: SearchItem): string {
  return `${item.title} ${item.summary} ${item.tags.join(' ')} ${item.extra} ${item.kindLabel}`.toLowerCase();
}

function scoreItem(item: SearchItem, lowerTerms: string[]): number {
  const title = item.title.toLowerCase();
  const meta = `${item.tags.join(' ')} ${item.extra}`.toLowerCase();
  let value = 0;
  if (lowerTerms.every((term) => title.includes(term))) value += 10;
  if (lowerTerms.some((term) => title.startsWith(term))) value += 4;
  if (lowerTerms.some((term) => meta.includes(term) || title.includes(term))) value += 2;
  return value;
}

export function searchItems(items: SearchItem[], query: string): SearchResult {
  const terms = splitTerms(query);
  if (terms.length === 0) return { items: [], total: 0, terms };
  const lowerTerms = terms.map((term) => term.toLowerCase());
  const matched = items
    .filter((item) => {
      const hay = haystack(item);
      return lowerTerms.every((term) => hay.includes(term));
    })
    .sort(
      (a, b) =>
        scoreItem(b, lowerTerms) - scoreItem(a, lowerTerms) ||
        b.date.localeCompare(a.date) ||
        a.title.localeCompare(b.title, 'zh-Hans-CN'),
    );
  return { items: matched, total: matched.length, terms };
}

const escapeHtml = (value: string) =>
  value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

const escapeRegExp = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function highlightText(text: string, terms: string[]): string {
  let html = escapeHtml(text);
  if (terms.length === 0) return html;
  const pattern = new RegExp(`(${terms.map((term) => escapeRegExp(escapeHtml(term))).join('|')})`, 'gi');
  html = html.replace(pattern, '<mark>$1</mark>');
  return html;
}

/** 结果条目里显示的辅助信息：类型 · 标签 · 日期 */
export function metaLine(item: SearchItem): string {
  const tags = item.tags.slice(0, 3).join(' · ');
  return [item.kindLabel, tags, item.date].filter(Boolean).join(' · ');
}

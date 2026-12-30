/**
 * 交互式新建一篇译文条目：
 *   npm run new:translation
 * 只需要准备好 PDF 文件和原文信息，脚本会生成 src/content/translations/<slug>.md。
 */
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'src', 'content', 'translations');
const rl = createInterface({ input, output });

const today = new Date();
const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

async function ask(question, fallback = '') {
  const suffix = fallback ? ` [${fallback}]` : '';
  const answer = (await rl.question(`${question}${suffix}: `)).trim();
  return answer || fallback;
}

async function askRequired(question, validate) {
  for (;;) {
    const answer = (await rl.question(`${question}: `)).trim();
    const error = validate ? validate(answer) : !answer ? '不能为空' : '';
    if (!error) return answer;
    console.log(`  ✗ ${error}`);
  }
}

const q = (value) => JSON.stringify(value);

try {
  console.log('\n新建译文条目\n');

  const slug = await askRequired('slug（英文/拼音，短横线连接，如 slow-interface）', (v) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)) return '只能使用小写字母、数字和短横线';
    if (existsSync(join(contentDir, `${v}.md`))) return `src/content/translations/${v}.md 已存在`;
    return '';
  });

  const title = await askRequired('译文标题');
  const date = await ask('发布日期 YYYY-MM-DD', todayStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error('日期格式应为 YYYY-MM-DD，已退出。');
    process.exit(1);
  }
  const summary = await ask('摘要（显示在列表和详情页，一句话概括）');
  const tagsRaw = await ask('标签（逗号分隔，如 设计, 阅读, 译文）', '译文');
  const tags = tagsRaw.split(/[,，]/).map((t) => t.trim()).filter(Boolean);

  const pdf = await ask('PDF 路径（public 下的绝对路径）', `/pdfs/translations/${slug}.pdf`);
  if (!pdf.startsWith('/') || !/\.pdf$/i.test(pdf)) {
    console.error('PDF 路径需要以 / 开头并以 .pdf 结尾，例如 /pdfs/translations/foo.pdf');
    process.exit(1);
  }
  const pdfPages = await ask('PDF 页数（可留空，阅读器会读取真实页数）');
  const docx = await ask('Word 原稿路径（可留空，例如 /docs/translations/foo.docx）');

  const originalTitle = await askRequired('原文标题');
  const originalAuthor = await askRequired('原作者');
  const sourceName = await ask('刊物 / 网站名称（可留空）');
  const sourceUrl = await askRequired('原文链接（https://…）', (v) => {
    try {
      const u = new URL(v);
      return u.protocol === 'http:' || u.protocol === 'https:' ? '' : '需要 http(s) 链接';
    } catch {
      return '不是合法的 URL';
    }
  });
  const license = await ask('授权说明（如：已获作者授权翻译 / CC BY-NC-SA 4.0）');
  const language = await ask('译文语言', '中文');

  const frontmatter = [
    '---',
    `title: ${q(title)}`,
    `date: ${date}`,
    `summary: ${q(summary)}`,
    `tags: [${tags.map(q).join(', ')}]`,
    'featured: false',
    'draft: false',
    `pdf: ${q(pdf)}`,
    ...(pdfPages ? [`pdfPages: ${Number(pdfPages)}`] : []),
    `originalTitle: ${q(originalTitle)}`,
    `originalAuthor: ${q(originalAuthor)}`,
    ...(sourceName ? [`sourceName: ${q(sourceName)}`] : []),
    `sourceUrl: ${q(sourceUrl)}`,
    `license: ${q(license)}`,
    `language: ${q(language)}`,
    ...(docx ? [`docx: ${q(docx)}`] : []),
    '---',
    '',
    '',
  ].join('\n');

  mkdirSync(contentDir, { recursive: true });
  writeFileSync(join(contentDir, `${slug}.md`), frontmatter, 'utf8');

  const pdfOnDisk = join(root, 'public', pdf.replace(/^\/+/, ''));
  console.log(`\n✓ 已创建 src/content/translations/${slug}.md`);
  if (!existsSync(pdfOnDisk)) {
    console.log(`! 还没有找到 PDF 文件：请把它放到 public${pdf}`);
  }
  if (docx) {
    const docxOnDisk = join(root, 'public', docx.replace(/^\/+/, ''));
    if (!existsSync(docxOnDisk)) console.log(`! 还没有找到 Word 文件：请把它放到 public${docx}`);
  }
  console.log('下一步：运行 npm run dev 预览，确认无误后 npm run build 构建。\n');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  rl.close();
}

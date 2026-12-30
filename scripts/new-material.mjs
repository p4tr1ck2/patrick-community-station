/**
 * 交互式新建一条资料（转载 / 参考 / 原文）：
 *   npm run new:material
 */
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'src', 'content', 'materials');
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
  const slug = await askRequired('slug（英文/拼音，短横线连接）', (v) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)) return '只能使用小写字母、数字和短横线';
    if (existsSync(join(contentDir, `${v}.md`))) return `src/content/materials/${v}.md 已存在`;
    return '';
  });
  const title = await askRequired('标题');
  const date = await ask('日期 YYYY-MM-DD', todayStr);
  const type = await ask('类型（repost=转载 / reference=资料 / original=原文）', 'reference');
  const summary = await ask('摘要（可留空）');
  const tagsRaw = await ask('标签（逗号分隔，可留空）');
  const tags = tagsRaw.split(/[,，]/).map((t) => t.trim()).filter(Boolean);
  const source = await ask('来源（站点/刊物/书名，可留空）');
  const author = await ask('原作者（可留空）');
  const externalUrl = await ask('外部原文链接（可留空）');
  const license = await ask('版权/授权说明（可留空）');
  const pdf = await ask('本地 PDF 路径（可留空，例如 /pdfs/materials/foo.pdf）');
  const pdfPages = pdf ? await ask('PDF 页数（可留空）') : '';

  if (!['repost', 'reference', 'original'].includes(type)) {
    console.error('类型只能是 repost / reference / original');
    process.exit(1);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error('日期格式应为 YYYY-MM-DD');
    process.exit(1);
  }
  if (externalUrl) {
    try {
      new URL(externalUrl);
    } catch {
      console.error('外部链接不是合法 URL');
      process.exit(1);
    }
  }

  const frontmatter = [
    '---',
    `title: ${q(title)}`,
    `date: ${date}`,
    `summary: ${q(summary)}`,
    `tags: [${tags.map(q).join(', ')}]`,
    'draft: false',
    `materialType: ${type}`,
    ...(source ? [`source: ${q(source)}`] : []),
    ...(author ? [`author: ${q(author)}`] : []),
    ...(externalUrl ? [`externalUrl: ${q(externalUrl)}`] : []),
    ...(license ? [`license: ${q(license)}`] : []),
    ...(pdf ? [`pdf: ${q(pdf)}`] : []),
    ...(pdf && pdfPages ? [`pdfPages: ${Number(pdfPages)}`] : []),
    '---',
    '',
    '',
  ].join('\n');

  mkdirSync(contentDir, { recursive: true });
  writeFileSync(join(contentDir, `${slug}.md`), frontmatter, 'utf8');
  console.log(`✓ 已创建 src/content/materials/${slug}.md`);
  if (pdf) {
    const pdfOnDisk = join(root, 'public', pdf.replace(/^\/+/, ''));
    if (!existsSync(pdfOnDisk)) console.log(`! 还没有找到 PDF：请放到 public${pdf}`);
  }
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  rl.close();
}

/**
 * 交互式新建一篇网页笔记：
 *   npm run new:note
 */
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const contentDir = join(root, 'src', 'content', 'notes');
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
  console.log('\n新建网页笔记\n');

  const slug = await askRequired('slug（英文/拼音，短横线连接，如 reading-notes）', (v) => {
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v)) return '只能使用小写字母、数字和短横线';
    if (existsSync(join(contentDir, `${v}.md`))) return `src/content/notes/${v}.md 已存在`;
    return '';
  });

  const title = await askRequired('标题');
  const date = await ask('发布日期 YYYY-MM-DD', todayStr);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    console.error('日期格式应为 YYYY-MM-DD，已退出。');
    process.exit(1);
  }
  const summary = await ask('摘要（一句话概括，显示在列表和 SEO 描述中）');
  const tagsRaw = await ask('标签（逗号分隔，如 随笔, 技术）', '随笔');
  const tags = tagsRaw.split(/[,，]/).map((t) => t.trim()).filter(Boolean);

  const content = [
    '---',
    `title: ${q(title)}`,
    `date: ${date}`,
    `summary: ${q(summary)}`,
    `tags: [${tags.map(q).join(', ')}]`,
    'featured: false',
    'draft: false',
    '---',
    '',
    '',
  ].join('\n');

  mkdirSync(contentDir, { recursive: true });
  writeFileSync(join(contentDir, `${slug}.md`), content, 'utf8');
  console.log(`\n✓ 已创建 src/content/notes/${slug}.md`);
  console.log('下一步：运行 npm run dev 预览。\n');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  rl.close();
}

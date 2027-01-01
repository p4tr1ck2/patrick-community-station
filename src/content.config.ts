import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const notes = defineCollection({
  loader: glob({ base: './src/content/notes', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    summary: z.string().default(''),
    tags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
  }),
});

const translations = defineCollection({
  loader: glob({ base: './src/content/translations', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    updated: z.coerce.date().optional(),
    summary: z.string().default(''),
    tags: z.array(z.string()).default([]),
    featured: z.boolean().default(false),
    draft: z.boolean().default(false),
    /** PDF 文件路径，放在 public/pdfs/ 下，例如 /pdfs/translations/xxx.pdf */
    pdf: z.string().regex(/^\/.*\.pdf$/i, 'pdf 必须是以 / 开头的 .pdf 路径'),
    /** PDF 页数（仅用于列表展示，阅读器会读取真实页数） */
    pdfPages: z.number().int().positive().optional(),
    /** 可选静态封面图路径（不填则用 PDF.js 渲染首页） */
    cover: z.string().optional(),
    /** 原文信息 */
    originalTitle: z.string(),
    originalAuthor: z.string(),
    sourceName: z.string().optional(),
    sourceUrl: z.url(),
    /** 授权与版权说明 */
    license: z.string().default(''),
    licenseUrl: z.url().optional(),
    /** 译文语言，默认中文 */
    language: z.string().default('中文'),
    /** 另一语言版本的译文 slug（同一 collection 内），用于双语对照入口 */
    pair: z.string().optional(),
    /** 可选的 Word 文档下载路径 */
    docx: z.string().optional(),
  }),
});

const materials = defineCollection({
  loader: glob({ base: './src/content/materials', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    date: z.coerce.date(),
    added: z.coerce.date().optional(),
    updated: z.coerce.date().optional(),
    summary: z.string().default(''),
    tags: z.array(z.string()).default([]),
    draft: z.boolean().default(false),
    /** repost = 转载 / reference = 参考资料 / original = 原文资料 */
    materialType: z.enum(['repost', 'reference', 'original']).default('reference'),
    /** 资料库分区：department-manual = 部门手册 / training-education = 训练与教育 / references = 参考资料 */
    section: z
      .enum([
        'department-manual',
        'training-education',
        'law-enforcement',
        'investigation-justice',
        'oversight-complaints',
        'specialized-units',
        'admin-organization',
        'forms-data',
        'reference-translation',
        'references',
      ])
      .optional(),
    /** 二级分类：例如 2024 Q3、FTSU */
    category: z.string().optional(),
    /** 三级分类：例如 分卷全文、季度更新、索引与准则、战术概念 */
    subcategory: z.string().optional(),
    /** 来源站点 / 刊物 / 书名（可选） */
    source: z.string().optional(),
    /** 原作者（可选） */
    author: z.string().optional(),
    /** 外部原文链接（可选） */
    externalUrl: z.url().optional(),
    /** 外部下载链接（可选，例如蓝奏云；填写后下载按钮指向该地址） */
    downloadUrl: z.url().optional(),
    /** 授权 / 版权说明（可选） */
    license: z.string().optional(),
    /** 可选的 PDF 路径：public/pdfs/materials/ 下的本地路径，或外部 PDF 地址（如 R2） */
    pdf: z.string().regex(/^(\/|https?:\/\/).+\.pdf$/i, 'pdf 必须是以 / 开头或 https:// 开头的 .pdf 地址').optional(),
    pdfPages: z.number().int().positive().optional(),
  }),
});

export const collections = { notes, translations, materials };

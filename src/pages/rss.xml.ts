import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getAllPosts } from '../lib/posts';
import { SITE } from '../config';

export async function GET(context: APIContext) {
  const posts = await getAllPosts();

  return rss({
    title: SITE.title,
    description: SITE.description,
    site: context.site ?? SITE.url,
    trailingSlash: true,
    customData: '<language>zh-cn</language>',
    items: posts.map((post) => ({
      title: post.title,
      pubDate: post.date,
      link: post.url,
      categories: post.tags,
      description: [post.summary, post.kind === 'translation' ? '（译文以 PDF 定稿发布，请访问详情页在线阅读或下载。）' : '']
        .filter(Boolean)
        .join(' '),
    })),
  });
}

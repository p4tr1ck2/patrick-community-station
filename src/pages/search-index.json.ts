import type { APIRoute } from 'astro';
import { getAllPosts, formatDateShort, kindLabel } from '../lib/posts';

export const GET: APIRoute = async () => {
  const posts = await getAllPosts();
  const index = posts.map((post) => ({
    title: post.title,
    summary: post.summary,
    tags: post.tags,
    kind: post.kind,
    kindLabel: kindLabel(post.kind, post.materialType),
    url: post.url,
    date: formatDateShort(post.date),
    extra:
      post.kind === 'translation'
        ? `${post.originalAuthor ?? ''} ${post.originalTitle ?? ''} ${post.language ?? ''}`.trim()
        : post.kind === 'material'
          ? `${post.originalAuthor ?? ''} ${post.source ?? ''} ${post.externalUrl ?? ''} ${post.category ?? ''} ${post.subcategory ?? ''}`.trim()
          : '',
  }));

  return new Response(JSON.stringify(index), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};

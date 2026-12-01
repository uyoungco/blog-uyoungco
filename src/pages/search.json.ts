import type { APIRoute } from 'astro';
import { asPost, sortedEntries } from '../data/posts';

function searchText(markdown: string) {
  return markdown
    .replace(/<!--[^]*?-->/g, ' ')
    .replace(/!?\[([^\]]+)]\([^\n)]+\)/g, '$1')
    .replace(/^\s{0,3}(?:#{1,6} |>|(?:`{3,}|~{3,})[^\n]*)/gm, '')
    .replace(/`([^`\n]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export const GET: APIRoute = async () => {
  const entries = (await sortedEntries()).map((entry) => {
    const { url, title, description, date, categories, tags } = asPost(entry);
    return { url, title, description, date, categories, tags, body: searchText(entry.body ?? '') };
  });
  return Response.json(entries);
};

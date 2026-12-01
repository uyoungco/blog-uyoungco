import { getCollection, type CollectionEntry } from 'astro:content';

export type Post = {
  url: string;
  title: string;
  description: string;
  excerpt: string;
  date: string;
  updatedDate?: string;
  cover?: string;
  featured: boolean;
  categories: string[];
  tags: string[];
  minutes: number;
};

export type Taxonomy = 'categories' | 'tags';
export type Term = { name: string; url: string; posts: Post[] };

type Entry = CollectionEntry<'blog'>;
const calendarDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai' });

export function postPath(entry: Entry) {
  return entry.data.permalink ?? `blog/${entry.id}`;
}

export function asPost(entry: Entry): Post {
  const { data, body = '' } = entry;
  const hanCount = body.match(/\p{Script=Han}/gu)?.length ?? 0;
  const wordCount = body.match(/[a-z\d]+/gi)?.length ?? 0;
  return {
    url: `/${postPath(entry)}/`,
    title: data.title,
    description: data.description,
    excerpt: data.excerpt ?? data.description,
    date: calendarDate.format(data.pubDate),
    updatedDate: data.updatedDate && calendarDate.format(data.updatedDate),
    cover: data.cover ?? data.heroImage?.src,
    featured: data.featured,
    categories: [...new Set(data.categories)],
    tags: [...new Set(data.tags)],
    minutes: Math.max(1, Math.round(hanCount / 320 + wordCount / 180)),
  };
}

export async function sortedEntries() {
  return (await getCollection('blog', ({ data }) => !data.draft)).sort(
    (a, b) => b.data.pubDate.getTime() - a.data.pubDate.getTime(),
  );
}

export async function getPosts() {
  return (await sortedEntries()).map(asPost);
}

export function groupPosts(posts: Post[], kind: Taxonomy): Term[] {
  const groups = new Map<string, Post[]>();
  for (const post of posts) {
    for (const name of post[kind]) {
      const group = groups.get(name);
      if (group) group.push(post);
      else groups.set(name, [post]);
    }
  }
  return [...groups]
    .map(([name, posts]) => ({ name, url: `/${kind}/${encodeURIComponent(name)}/`, posts }))
    .sort((a, b) => b.posts.length - a.posts.length || a.name.localeCompare(b.name, 'zh-CN'));
}

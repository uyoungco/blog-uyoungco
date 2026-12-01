import rss from '@astrojs/rss';
import { SITE_DESCRIPTION, SITE_TITLE } from '../consts';
import { postPath, sortedEntries } from '../data/posts';

/** @type {import('astro').APIRoute} */
export async function GET({ site }) {
  return rss({
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    site,
    items: (await sortedEntries()).map((post) => ({ ...post.data, link: `/${postPath(post)}/` })),
    customData: '<language>zh-CN</language>',
  });
}

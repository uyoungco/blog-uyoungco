import { motion, useReducedMotion } from 'motion/react';
import { useLayoutEffect, useState } from 'react';
import { SITE_DESCRIPTION, SITE_SUBTITLE } from '../../consts';
import type { Post, Term } from '../../data/posts';
import { themeImage } from '../../data/site';
import { searchOpenAtom, themeAtom, useAppAtomValue, useAppSetAtom } from './state';

export function HomeHero() {
  const liveTheme = useAppAtomValue(themeAtom);
  const [hydrated, setHydrated] = useState(false);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    setHydrated(true);
  }, []);

  const isNight = hydrated ? liveTheme !== 'maruki-light' : true;
  const heroSrc = isNight
    ? `${themeImage}/backgrounds/hero-group-photo-night.jpg`
    : `${themeImage}/backgrounds/hero-group-photo.jpg`;
  const heroAlt = isNight
    ? '怪盗团在东京月夜天台拍下的怪盗装合照'
    : '怪盗团在东京观景台拍下的夏日黄昏合照';
  const heroCaption = isNight ? '东京月夜 · 怪盗团的异世界之夜' : '东京黄昏 · 怪盗团的日常夏日';

  return (
    <section
      className={`p5-hero${isNight ? ' is-night' : ''}`}
      id="p5-home-hero"
      aria-labelledby="hero-title"
    >
      <div className="hero-photo-layer">
        <motion.img
          key={heroSrc}
          className="hero-photo"
          id="p5-hero-photo"
          src={heroSrc}
          alt={heroAlt}
          width="2200"
          height="1228"
          fetchPriority="high"
          initial={false}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: reduceMotion ? 0 : 0.35, ease: 'easeOut' }}
        />
      </div>
      <div className="hero-scrim-left" aria-hidden="true" />
      <div className="hero-warm-glow" aria-hidden="true" />
      <div className="hero-p5-accent" aria-hidden="true" />
      <div className="wrap hero-layout">
        <div className="hero-copy">
          <div className="hero-kicker">
            <span className="kicker-main">
              <i className="kicker-dot" aria-hidden="true" />
              PHANTOM LOG
            </span>
            <span className="kicker-year">SUMMER · 2021</span>
          </div>
          <h1 className="hero-title" id="hero-title">
            <span className="hero-title-l1">夏日同行，</span>
            <span className="hero-title-l2">
              <span className="title-accent-word">故事</span>
              <span className="title-cutout-word">继续</span>
            </span>
          </h1>
          <p className="hero-description">记录生活的点滴，收藏那些闪耀的瞬间。</p>
          <div className="hero-actions">
            <a className="hero-cta" href="#recent-posts">
              <span>
                进入博客{' '}
                <span className="cta-arrow" aria-hidden="true">
                  →
                </span>
              </span>
            </a>
            <span className="hero-photo-caption">
              <i className="caption-gem" aria-hidden="true" />
              <span id="p5-hero-caption-text">{heroCaption}</span>
            </span>
          </div>
        </div>
      </div>
      <div className="hero-soft-fade" aria-hidden="true" />
    </section>
  );
}

export function SearchButton() {
  const openSearch = useAppSetAtom(searchOpenAtom);
  return (
    <button className="dossier-search" type="button" onClick={() => openSearch(true)}>
      <span>快速检索全站文章…</span>
      <kbd>⌘K /</kbd>
    </button>
  );
}

export function PostDate({ date }: { date: string }) {
  return <time dateTime={date}>{date.replaceAll('-', '.')}</time>;
}

export function excerptFor(text: string, limit: number) {
  const characters = Array.from(text);
  return characters.length > limit ? `${characters.slice(0, limit).join('')}…` : text;
}

export function PostCards({ posts, start = 1 }: { posts: Post[]; start?: number }) {
  if (!posts.length) return <p className="empty-state">暂无文章。</p>;

  return (
    <div className="post-grid">
      {posts.map((post, index) => (
        <article className="post-card" key={post.url}>
          <a href={post.url} aria-label={post.title}>
            <div
              className={`post-cover${post.cover ? '' : ` is-generative gen-v${((start + index) % 3) + 1}`}`}
              aria-hidden="true"
            >
              {post.cover ? (
                <img src={post.cover} alt="" width="1200" height="675" loading="lazy" decoding="async" />
              ) : (
                <span className="gen-kicker">
                  {(post.tags.slice(0, 2).join(' · ') || post.categories[0] || 'BLOG NOTE').toUpperCase()}
                </span>
              )}
              <span className="card-num">{String(start + index).padStart(2, '0')}</span>
            </div>
            <div className="post-card-body">
              <div className="post-meta">
                {post.categories[0] && (
                  <span className="cat-tag">
                    <span>{post.categories[0]}</span>
                  </span>
                )}
                <PostDate date={post.date} />
              </div>
              <h3>{post.title}</h3>
              <p>{excerptFor(post.excerpt, 85)}</p>
              <span className="card-arrow" aria-hidden="true">
                →
              </span>
            </div>
          </a>
        </article>
      ))}
    </div>
  );
}

export function FeaturedPost({ post, tags }: { post: Post; tags: Pick<Term, 'name' | 'url'>[] }) {
  return (
    <div className="editorial-top">
      <article className="featured-card">
        <a
          className={`featured-media${post.cover ? '' : ' is-generative'}`}
          href={post.url}
          aria-label={`阅读 ${post.title}`}
        >
          {post.cover ? (
            <img src={post.cover} alt="" width="1200" height="675" decoding="async" />
          ) : (
            <span className="gen-kicker">
              {(post.tags.slice(0, 2).join(' · ') || post.categories[0] || 'BLOG NOTE').toUpperCase()}
            </span>
          )}
          <span className="calling-stamp">FEATURED · 最新预告</span>
          <span className="featured-index" aria-hidden="true">
            01
          </span>
        </a>
        <div className="featured-body">
          <div>
            <div className="post-meta">
              {post.categories[0] && (
                <span className="cat-tag">
                  <span>{post.categories[0]}</span>
                </span>
              )}
              <PostDate date={post.date} />
              <span>约 {post.minutes} 分钟阅读</span>
            </div>
            <h3>
              <a href={post.url}>{post.title}</a>
            </h3>
            <p className="featured-excerpt">{excerptFor(post.excerpt, 110)}</p>
          </div>
          <div>
            <div className="tag-row">
              {post.tags.slice(0, 4).map((tag) => (
                <a key={tag} className="mini-tag" href={`/tags/${encodeURIComponent(tag)}/`}>
                  #{tag}
                </a>
              ))}
            </div>
            <a className="read-cta" href={post.url}>
              <span>阅读全文 →</span>
            </a>
          </div>
        </div>
      </article>
      <aside className="side-dossier" aria-label="站点速报">
        <div>
          <div className="dossier-head">
            <h3 className="dossier-title">PHANTOM DOSSIER</h3>
            <span className="dossier-status">ONLINE</span>
          </div>
          <p className="dossier-bio">
            {SITE_SUBTITLE}。{SITE_DESCRIPTION}
          </p>
        </div>
        {tags.length > 0 && (
          <div>
            <div className="dossier-label">高频标签 · HOT TAGS</div>
            <div className="cloud-tags">
              {tags.slice(0, 8).map((tag) => (
                <a key={tag.name} className="cloud-tag" href={tag.url}>
                  {tag.name}
                </a>
              ))}
            </div>
          </div>
        )}
        <SearchButton />
      </aside>
    </div>
  );
}

export function CollectionPage({
  title,
  posts,
  back,
}: {
  title: string;
  posts: Post[];
  back?: { url: string; label: string };
}) {
  return (
    <>
      <div className="scene-banner" aria-hidden="true">
        <img
          className="banner-backdrop"
          src={`${themeImage}/backgrounds/page.webp`}
          alt=""
          fetchPriority="high"
        />
      </div>
      <section className="wrap inner-page">
        <div className="section-heading">
          <h1>{title}</h1>
          {back && (
            <a className="more-link" href={back.url}>
              {back.label} →
            </a>
          )}
        </div>
        <PostCards posts={posts} />
      </section>
    </>
  );
}

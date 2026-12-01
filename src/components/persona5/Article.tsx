import { motion, useMotionValueEvent, useScroll } from 'motion/react';
import { ChevronDown, Heart } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import type { Post } from '../../data/posts';
import CopyButton from './CopyButton';
import { PostDate } from './Editorial';
import {
  readingKey,
  readingModeAtom,
  readingPreferenceAtom,
  readPreference,
  savePreference,
  useAppAtomValue,
  useAppSetAtom,
} from './state';

type Heading = { depth: number; slug: string; text: string };
type Neighbor = Pick<Post, 'title' | 'url'>;

type Props = {
  post: Post;
  headings: Heading[];
  canonical: string;
  newer?: Neighbor;
  older?: Neighbor;
  children: ReactNode;
};

function ModeButton() {
  const readingMode = useAppAtomValue(readingModeAtom);
  const setMode = useAppSetAtom(readingPreferenceAtom);
  const [hydrated, setHydrated] = useState(false);

  useLayoutEffect(() => {
    setHydrated(true);
  }, []);

  const isPaper = hydrated && readingMode === 'leblanc';

  function toggle() {
    const next = isPaper ? 'metaverse' : 'leblanc';
    setMode(next);
    savePreference(readingKey, next);
  }

  return (
    <button className="p5-mode-pill-inline" type="button" aria-pressed={isPaper} onClick={toggle}>
      <span>{isPaper ? '切至异世界阅读' : '切至卢布朗手账'}</span>
    </button>
  );
}

export default function Article({ post, headings, canonical, newer, older, children }: Props) {
  const article = useRef<HTMLElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string }>();
  const [percentage, setPercentage] = useState(0);
  const [activeHeading, setActiveHeading] = useState('');
  const [tocOpen, setTocOpen] = useState(false);
  const [liked, setLiked] = useState(false);
  const likeKey = `p5-post-like:${post.url}`;
  const { scrollY, scrollYProgress } = useScroll({ target: article, offset: ['start 0.25', 'end end'] });
  const [year, month, day] = post.date.split('-');

  useEffect(() => setLiked(readPreference(likeKey) === 'true'), [likeKey]);

  useMotionValueEvent(scrollYProgress, 'change', (value) => setPercentage(Math.round(value * 100)));
  useMotionValueEvent(scrollY, 'change', () => {
    const heading = headings.findLast((item) => {
      const element = document.getElementById(item.slug);
      return element && element.getBoundingClientRect().top <= 120;
    });
    setActiveHeading(heading?.slug ?? '');
  });

  useEffect(() => {
    if (lightbox && !dialog.current?.open) dialog.current?.showModal();
  }, [lightbox]);

  useEffect(() => {
    const images = [...(content.current?.querySelectorAll('img') ?? [])].filter(
      (image) => !image.closest('a, button'),
    );
    const buttons = images.map((image) => {
      const button = document.createElement('button');
      button.className = 'p5-image-trigger';
      button.type = 'button';
      button.setAttribute('aria-label', `放大图片${image.alt ? ` · ${image.alt}` : ''}`);
      button.addEventListener('click', () =>
        setLightbox({ src: image.currentSrc || image.src, alt: image.alt }),
      );
      image.before(button);
      button.append(image);
      return button;
    });
    return () => buttons.forEach((button, index) => button.replaceWith(images[index]));
  }, []);

  return (
    <>
      <div className="p5-post-top-progress" aria-hidden="true">
        <motion.div className="p5-post-top-progress-fill" style={{ scaleX: scrollYProgress }} />
      </div>
      <header className={`p5-post-hero${post.cover ? '' : ' is-no-cover'}`} id="top">
        {post.cover && (
          <div className="p5-post-hero-media" aria-hidden="true">
            <img className="p5-post-hero-img" src={post.cover} alt="" fetchPriority="high" />
          </div>
        )}
        <div className="p5-post-hero-scrim" aria-hidden="true" />
        <div className="p5-post-hero-slashes" aria-hidden="true" />
        <div className="p5-post-hero-inner">
          <time className="p5-post-calendar" dateTime={post.date} aria-label={`发布日期 ${post.date}`}>
            <span className="p5-cal-top">
              <span className="p5-cal-month">{month}</span>
              <span className="p5-cal-sep">/</span>
              <span className="p5-cal-day">{day}</span>
            </span>
            <span className="p5-cal-bottom">
              <span className="p5-cal-year">{year}</span>
            </span>
          </time>
          <div className="p5-post-hero-copy">
            <div className="p5-brief-kicker">
              <span>
                <i className="p5-kicker-diamond" aria-hidden="true" />
                PALACE INFILTRATION BRIEF
              </span>
            </div>
            <h1 className="p5-post-title">{post.title}</h1>
            <p className="p5-post-subtitle">{post.description}</p>
            <div className="p5-post-meta-bar">
              {post.categories.map((category) => (
                <a
                  className="p5-category-badge"
                  href={`/categories/${encodeURIComponent(category)}/`}
                  key={category}
                >
                  <span className="p5-cat-prefix">
                    <span>PALACE</span>
                  </span>
                  <span className="p5-cat-name">
                    <span>{category}</span>
                  </span>
                </a>
              ))}
              {post.tags.length > 0 && (
                <nav className="p5-ransom-tags" aria-label="文章标签">
                  {post.tags.map((tag) => (
                    <a className="p5-ransom-tag" key={tag} href={`/tags/${encodeURIComponent(tag)}/`}>
                      # {tag}
                    </a>
                  ))}
                </nav>
              )}
              <div className="p5-read-stats">
                <span>约 {post.minutes} 分钟阅读</span>
                {post.updatedDate && (
                  <span>
                    修订于 <PostDate date={post.updatedDate} />
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>
      <div className="p5-post-workspace">
        <div className="p5-post-main-column">
          <article className="p5-post-paper" ref={article}>
            <div className="p5-post-paper-strip">
              <span className="p5-paper-strip-left">
                <i className="p5-strip-dot" aria-hidden="true" />
                <span>作战卷宗</span>
              </span>
              <ModeButton />
            </div>
            <div className="p5-post-content" ref={content}>
              {children}
            </div>
          </article>
          <section className="p5-mission-footer" aria-label="文章分享与相邻文章">
            <div className="p5-copyright-card">
              <div className="p5-copyright-head">
                <span className="p5-calling-badge">
                  <span>分享本文</span>
                </span>
              </div>
              <div className="p5-permalink-box">
                <a className="p5-permalink-url" href={post.url}>
                  {canonical}
                </a>
                <CopyButton className="p5-copy-link-mini" value={canonical} />
              </div>
            </div>
            <div className="p5-support-bar">
              <button
                className="p5-support-btn"
                type="button"
                aria-pressed={liked}
                onClick={() => {
                  savePreference(likeKey, String(!liked));
                  setLiked(!liked);
                }}
              >
                <Heart size={18} fill={liked ? 'currentColor' : 'none'} aria-hidden="true" />
                {liked ? '已支持怪盗团' : '支持怪盗团'}
              </button>
            </div>
            {(newer || older) && (
              <nav className="p5-post-nav" aria-label="相邻文章">
                {newer && (
                  <a className="p5-nav-card" href={newer.url}>
                    <span>上一篇</span>
                    <h2 className="p5-nav-card-title">{newer.title}</h2>
                  </a>
                )}
                {older && (
                  <a className="p5-nav-card" href={older.url}>
                    <span>下一篇</span>
                    <h2 className="p5-nav-card-title">{older.title}</h2>
                  </a>
                )}
              </nav>
            )}
          </section>
        </div>
        <aside className="p5-post-sidebar p5-reading-sidebar" aria-label="文章目录与阅读工具">
          <section className="p5-route-card" aria-label="阅读进度">
            <div className="p5-route-head">
              <span className="p5-route-label">潜入路线</span>
              <span className="p5-route-percent">{percentage}%</span>
            </div>
            <div className="p5-route-track" aria-hidden="true">
              <motion.div className="p5-route-fill" style={{ scaleX: scrollYProgress }} />
            </div>
          </section>
          {headings.length > 0 && (
            <nav className="p5-toc-card" aria-label="文章章节目录">
              <h2 className="p5-toc-title">
                <span>SAFE ROOMS</span>
                <span className="p5-toc-sub">章节目录</span>
              </h2>
              <ol className="p5-toc-list">
                {headings.map((heading) => (
                  <li
                    key={heading.slug}
                    className={`p5-toc-item${heading.depth > 2 ? ' is-level-3' : ''}${activeHeading === heading.slug ? ' is-active' : ''}`}
                  >
                    <a
                      className="p5-toc-link"
                      aria-current={activeHeading === heading.slug ? 'location' : undefined}
                      href={`#${encodeURIComponent(heading.slug)}`}
                    >
                      {heading.text}
                    </a>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          <div className="p5-utility-dock">
            <a className="p5-util-btn" href="#top">
              ↑ 返回顶部
            </a>
          </div>
        </aside>
      </div>
      {headings.length > 0 && (
        <div className="p5-reading-mobile">
          <button
            type="button"
            className="p5-mobile-fab is-primary"
            aria-expanded={tocOpen}
            aria-controls="p5-mobile-toc"
            onClick={() => setTocOpen(!tocOpen)}
          >
            <ChevronDown size={16} aria-hidden="true" />
            目录 · {percentage}%
          </button>
          <nav id="p5-mobile-toc" className="p5-toc-card" aria-label="文章章节目录" hidden={!tocOpen}>
            <ol className="p5-toc-list">
              {headings.map((heading) => (
                <li className="p5-toc-item" key={heading.slug}>
                  <a
                    className="p5-toc-link"
                    href={`#${encodeURIComponent(heading.slug)}`}
                    onClick={() => setTocOpen(false)}
                  >
                    {heading.text}
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        </div>
      )}
      <dialog
        className="p5-image-dialog"
        ref={dialog}
        aria-label="图片预览"
        onClose={() => setLightbox(undefined)}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current?.close();
        }}
      >
        {lightbox && (
          <>
            <form method="dialog">
              <button className="search-close" type="submit">
                关闭 ✕
              </button>
            </form>
            <figure>
              <img src={lightbox.src} alt={lightbox.alt} />
              <figcaption>{lightbox.alt}</figcaption>
            </figure>
          </>
        )}
      </dialog>
    </>
  );
}

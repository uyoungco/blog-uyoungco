import { motion, useReducedMotion } from 'motion/react';
import { useLayoutEffect, useState } from 'react';
import type { Term } from '../../data/posts';
import { themeImage } from '../../data/site';
import { PostDate } from './Editorial';
import { themeAtom, useAppAtomValue } from './state';

export function Tags({ terms }: { terms: Term[] }) {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Term>();
  const [byName, setByName] = useState(false);
  const liveTheme = useAppAtomValue(themeAtom);
  const [hydrated, setHydrated] = useState(false);
  const reduceMotion = useReducedMotion();

  useLayoutEffect(() => {
    setHydrated(true);
  }, []);

  const isLight = hydrated && liveTheme === 'maruki-light';
  const heroBgSrc = isLight
    ? `${themeImage}/backgrounds/metaverse-eye-bg-light.jpg`
    : `${themeImage}/backgrounds/metaverse-eye-bg.jpg`;
  const matches = terms.filter((term) => term.name.toLowerCase().includes(query.trim().toLowerCase()));
  if (byName) matches.sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

  return (
    <>
      <section className="mt-hero" aria-labelledby="mt-page-heading">
        <div className="mt-hero-art" aria-hidden="true">
          <img src={heroBgSrc} alt="" />
        </div>
        <div className="mt-hero-scrim" aria-hidden="true" />
        <div className="mt-hero-slash" aria-hidden="true" />
        <div className="wrap">
          <div className="mt-hero-grid">
            <div>
              <div className="mt-hud-strip">
                <span className="mt-hud-badge">METAVERSE NAVIGATOR</span>
              </div>
              <h1 className="mt-title" id="mt-page-heading">
                <span className="mt-title-ransom" aria-hidden="true">
                  {[...'TAGS'].map((char, index) => (
                    <span className={`mt-letter mt-letter--${index + 1}`} key={char}>
                      {char}
                    </span>
                  ))}
                </span>
                <span className="mt-title-cn">异世界导航</span>
              </h1>
              <p className="mt-lead">用关键词定位技术笔记和生活随笔。</p>
            </div>
          </div>
          <div className="mt-navigator-bar">
            <div className="mt-search-box" role="search">
              <label className="mt-search-prefix" htmlFor="mt-tag-search">
                查找标签
              </label>
              <div className="mt-search-input-wrap">
                <input
                  id="mt-tag-search"
                  className="mt-search-input"
                  type="search"
                  placeholder="输入关键词"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </div>
            </div>
            <div className="mt-signal-pill" role="status">
              <span className="mt-signal-tag">{matches.length} 个标签</span>
            </div>
          </div>
        </div>
      </section>
      <section className="wrap mt-section mt-cloud-section" aria-labelledby="mt-cloud-heading">
        <div className="mt-section-head">
          <h2 className="mt-section-title" id="mt-cloud-heading">
            预告信剪报标签墙
          </h2>
          <div className="mt-controls" role="group" aria-label="标签排序">
            <button
              className="mt-ctrl-btn"
              type="button"
              aria-pressed={!byName}
              onClick={() => setByName(false)}
            >
              <span>按热度排序</span>
            </button>
            <button
              className="mt-ctrl-btn"
              type="button"
              aria-pressed={byName}
              onClick={() => setByName(true)}
            >
              <span>按名称排序</span>
            </button>
          </div>
        </div>
        <div className="mt-cloud-stage">
          <div className="mt-cloud-art" aria-hidden="true">
            <img src={`${themeImage}/backgrounds/calling-card-splatter.jpg`} alt="" loading="lazy" />
          </div>
          {matches.length ? (
            <ul className="mt-tag-cloud p5-tag-buttons">
              {matches.map((term, index) => (
                <li key={term.url}>
                  <motion.button
                    type="button"
                    aria-pressed={selected?.url === term.url}
                    onClick={() => setSelected(selected?.url === term.url ? undefined : term)}
                    whileTap={reduceMotion ? undefined : { scale: 0.94 }}
                    style={{ rotate: [-3, 2, 0][index % 3] }}
                  >
                    #{term.name} <small>{term.posts.length}</small>
                  </motion.button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="empty-state">暂无匹配标签。</p>
          )}
        </div>
      </section>
      {selected && (
        <motion.section
          className="wrap mt-section mt-targets-section"
          key={selected.url}
          initial={reduceMotion ? false : { opacity: 0.55 }}
          animate={{ opacity: 1 }}
          aria-label="标签关联文章"
        >
          <div className="mt-section-head">
            <h2 className="mt-section-title">#{selected.name}</h2>
            <a className="more-link" href={selected.url}>
              查看全部 →
            </a>
          </div>
          <ul className="p5-tag-posts">
            {selected.posts.slice(0, 5).map((post) => (
              <li key={post.url}>
                <a href={post.url}>{post.title}</a>
                <PostDate date={post.date} />
              </li>
            ))}
          </ul>
        </motion.section>
      )}
    </>
  );
}

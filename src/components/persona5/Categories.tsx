import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { useRef, useState } from 'react';
import type { Post, Term } from '../../data/posts';
import { themeImage } from '../../data/site';
import { PostDate } from './Editorial';
import { MetroMap, metroLayout, padStation } from './MetroMap';

const stationEntrance = { opacity: 0, x: 26, skewX: -6 };
const stationResting = { opacity: 1, x: 0, skewX: 0 };
const stationTransition = { duration: 0.24, ease: [0.16, 1, 0.3, 1] as const };

function StationPosts({ posts, mobile = false }: { posts: Post[]; mobile?: boolean }) {
  return (
    <ul className={mobile ? 'mobile-post-list' : 'info-post-list'}>
      {posts.map((post) => {
        const date = (
          <time className={mobile ? 'mobile-post-date' : 'info-post-date'} dateTime={post.date}>
            {post.date.replaceAll('-', '.')}
          </time>
        );
        return (
          <li key={post.url}>
            <a className={mobile ? 'mobile-post-link' : 'info-post-link'} href={post.url} title={post.title}>
              {!mobile && date}
              <span className={mobile ? 'mobile-post-title' : 'info-post-title'}>{post.title}</span>
              {mobile ? (
                date
              ) : (
                <span className="info-post-arrow" aria-hidden="true">
                  ▶
                </span>
              )}
            </a>
          </li>
        );
      })}
    </ul>
  );
}

export default function Categories({ terms }: { terms: Term[] }) {
  const [active, setActive] = useState(0);
  const [mobileExpanded, setMobileExpanded] = useState(true);
  const archiveLink = useRef<HTMLAnchorElement>(null);
  const reduceMotion = useReducedMotion();
  const layout = metroLayout(terms);
  const selected = layout.stations[active];
  const totalPosts = new Set(terms.flatMap((term) => term.posts.map((post) => post.url))).size;

  function toggleMobileStation(index: number) {
    setMobileExpanded(index !== active || !mobileExpanded);
    setActive(index);
  }

  return (
    <section className="p5r-categories-page" aria-label="分类导航 · 东京快速移动线路图">
      <div className="metro-bg-red-slash" aria-hidden="true" />
      <div className="metro-bg-artwork" aria-hidden="true" />
      <div className="metro-bg-texture" aria-hidden="true" />
      <div className="metro-bg-vignette" aria-hidden="true" />
      <div className="metro-bg-stripe" aria-hidden="true" />
      <div className="metro-container">
        <header className="metro-header">
          <div className="metro-title-block">
            <div className="metro-kicker">
              <span className="metro-kicker-tag">
                <span>FAST TRAVEL // CATEGORIES</span>
              </span>
              <span className="metro-kicker-sub">
                <span>TOKYO METRO</span>
              </span>
            </div>
            <h1 className="metro-main-title">
              <span className="metro-title-en" aria-hidden="true">
                C<span className="accent-char">A</span>TEGORIES
              </span>
              <span className="metro-title-zh">
                <span>区域分类导航</span>
              </span>
            </h1>
          </div>
          <div className="metro-stats" aria-label="站点与情报统计">
            <div className="metro-stat-badge">
              <span className="metro-stat-code">STATIONS</span>
              <span className="metro-stat-num">{padStation(terms.length)}</span>
              <span className="metro-stat-label">个站点</span>
            </div>
            <div className="metro-stat-badge is-yellow">
              <span className="metro-stat-code">INTEL LOGS</span>
              <span className="metro-stat-num">{padStation(totalPosts)}</span>
              <span className="metro-stat-label">篇情报</span>
            </div>
          </div>
        </header>
        {selected ? (
          <>
            <div className="metro-workspace">
              <MetroMap
                layout={layout}
                active={active}
                onSelect={setActive}
                onOpen={() => archiveLink.current?.click()}
              />
              <aside className="metro-info-panel" aria-live="polite" aria-label="站点情报预览">
                <AnimatePresence initial={false}>
                  <motion.div
                    className="info-animated-body"
                    key={selected.term.url}
                    initial={reduceMotion ? false : stationEntrance}
                    animate={stationResting}
                    transition={stationTransition}
                  >
                    <div className="info-hero">
                      <div className="info-hero-art" aria-hidden="true" />
                      <div className="info-hero-scrim" aria-hidden="true" />
                      <div className="info-hero-ribbon" aria-hidden="true" />
                      <div className="info-kicker-row">
                        <span className="info-code-pill">
                          <span>{selected.area}</span>
                        </span>
                        <span className="info-line-tag">{selected.lineName}</span>
                      </div>
                      <h2 className="info-station-name">{selected.term.name}</h2>
                      <div className="info-station-meta">
                        <span className="info-subtitle-tag">
                          <span>{selected.subtitle}</span>
                        </span>
                        <span className="info-count-pill">
                          <span>{selected.term.posts.length} 篇情报</span>
                        </span>
                      </div>
                    </div>
                    <div className="info-list-head">
                      <span>AREA INTEL // 最新情报列表</span>
                      <span>按时间倒序</span>
                    </div>
                    <StationPosts posts={selected.term.posts} />
                    <div className="info-footer">
                      <a className="info-cta-btn" href={selected.term.url} ref={archiveLink}>
                        <span className="info-cta-copy">
                          <span className="info-cta-en">GO TO AREA // FAST TRAVEL</span>
                          <span className="info-cta-zh">查看全部归档</span>
                        </span>
                        <span className="info-cta-arrow" aria-hidden="true">
                          →
                        </span>
                      </a>
                    </div>
                  </motion.div>
                </AnimatePresence>
              </aside>
            </div>
            <div className="metro-mobile-line" aria-label="移动端垂直东京电车分类线路">
              {layout.stations.map(({ area, subtitle, term }, index) => {
                const open = index === active && mobileExpanded;
                const panelId = `metro-mobile-station-${index}`;
                return (
                  <div className={`mobile-station-item${open ? ' is-open' : ''}`} key={term.url}>
                    <span className="mobile-station-dot" aria-hidden="true" />
                    <button
                      type="button"
                      className="mobile-station-trigger"
                      aria-expanded={open}
                      aria-controls={panelId}
                      onClick={() => toggleMobileStation(index)}
                    >
                      <span className="mobile-station-meta">
                        <span className="mobile-station-sub">
                          {area} · {subtitle}
                        </span>
                        <span className="mobile-station-title">{term.name}</span>
                      </span>
                      <span className="mobile-station-right">
                        <span className="mobile-station-count">{term.posts.length} 篇</span>
                        <span className="mobile-station-chevron" aria-hidden="true">
                          ▶
                        </span>
                      </span>
                    </button>
                    <div id={panelId} hidden={!open}>
                      <AnimatePresence initial={false}>
                        {open && (
                          <motion.div
                            className="mobile-station-body"
                            initial={reduceMotion ? false : stationEntrance}
                            animate={stationResting}
                            transition={stationTransition}
                          >
                            <StationPosts posts={term.posts} mobile />
                            <div className="mobile-cta-wrap">
                              <a className="mobile-cta-btn" href={term.url}>
                                <span>GO TO AREA / 查看全部归档</span>
                                <span aria-hidden="true">→</span>
                              </a>
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <div className="metro-empty-state">
            <span className="metro-empty-code">NO SIGNAL // 404 METRO</span>
            <h2>暂无区域站点数据</h2>
            <p>文章添加分类后，对应站点会显示在东京快速移动线路图上。</p>
          </div>
        )}
      </div>
    </section>
  );
}

export function CategoryArchive({ term }: { term: Term }) {
  return (
    <>
      <div className="scene-banner">
        <img
          className="banner-backdrop"
          src={`${themeImage}/backgrounds/categories.webp`}
          alt=""
          fetchPriority="high"
        />
        <div className="wrap banner-subjects" role="group" aria-label="头图角色">
          <div className="banner-character" data-character="skull">
            <img src={`${themeImage}/artwork/skull.png`} alt="坂本龙司" width={500} height={500} />
          </div>
          <div className="banner-character" data-character="noir">
            <img src={`${themeImage}/artwork/noir.png`} alt="奥村春" width={500} height={500} />
          </div>
        </div>
      </div>
      <section className="wrap inner-page">
        <div className="section-heading">
          <h1>{term.name}</h1>
        </div>
        <ol className="archive-list">
          {term.posts.map((post) => (
            <li key={post.url}>
              <a href={post.url}>{post.title}</a>
              <PostDate date={post.date} />
            </li>
          ))}
        </ol>
      </section>
    </>
  );
}

import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import type { Post } from '../../data/posts';
import { themeImage } from '../../data/site';
import { excerptFor } from './Editorial';
import { searchOpenAtom, useAppSetAtom } from './state';

const viewKey = 'velvet-archive-view';
const months = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const weekdays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const pad = (number: number) => String(number).padStart(2, '0');
const views = { timeline: '全书时间轴', compendium: '紧凑名录' } as const;
type View = keyof typeof views;
type Filters = { year: string; month: string; category: string; tag: string; query: string };
const emptyFilters: Filters = { year: '', month: '', category: '', tag: '', query: '' };

type Entry = ReturnType<typeof archiveEntry>;
type Year = { year: string; entries: Entry[]; counts: number[] };
type Count = { name: string; count: number };

function archiveEntry(post: Post, index: number) {
  const [year, month, day] = post.date.split('-');
  const category = post.categories[0] ?? '未分类';
  const summary = excerptFor(post.excerpt, 105);
  return {
    ...post,
    index: pad(index + 1),
    year,
    month,
    day,
    weekday: weekdays[new Date(`${post.date}T00:00:00Z`).getUTCDay()],
    category,
    summary,
    keywords: [post.title, summary, category, ...post.tags, post.date].join(' ').toLowerCase(),
  };
}

function groupYears(entries: Entry[]) {
  const groups = new Map<string, Year>();
  for (const entry of entries) {
    let group = groups.get(entry.year);
    if (!group) {
      group = { year: entry.year, entries: [], counts: Array<number>(12).fill(0) };
      groups.set(entry.year, group);
    }
    group.entries.push(entry);
    group.counts[Number(entry.month) - 1]++;
  }
  return [...groups.values()];
}

function rankCounts(counts: Map<string, number>): Count[] {
  return [...counts]
    .sort(([nameA, countA], [nameB, countB]) => countB - countA || nameA.localeCompare(nameB, 'en'))
    .map(([name, count]) => ({ name, count }));
}

function formatMatch(filters: Filters) {
  const { year, month, category, tag, query } = filters;
  return [
    year && (month ? `时间：${year}-${month}` : `年份：${year}`),
    category && `分类：${category}`,
    tag && `标签：#${tag}`,
    query.trim() && `关键词：“${query.trim()}”`,
  ]
    .filter(Boolean)
    .join(' · ');
}

function ArchiveHero({
  title,
  total,
  years,
  tagCount,
  latest,
}: {
  title: string;
  total: number;
  years: Year[];
  tagCount: number;
  latest?: string;
}) {
  const span = years.length > 1 ? `${years.at(-1)?.year}—${years[0].year}` : (years[0]?.year ?? '—');
  const stats = [
    ['收录条目', pad(total)],
    ['时间跨度', span],
    ['主题标签', pad(tagCount)],
    ['最近收录', latest?.replaceAll('-', '.') ?? '—'],
  ];
  return (
    <section className="velvet-hero" aria-labelledby="velvet-title">
      <div className="velvet-hero-art" aria-hidden="true" />
      <div className="velvet-hero-scrim" aria-hidden="true" />
      <div className="velvet-hero-dust" aria-hidden="true" />
      <div className="velvet-hero-blend" aria-hidden="true" />
      <div className="velvet-hero-ribbon" aria-hidden="true" />
      <div className="wrap velvet-hero-grid">
        <div className="velvet-hero-copy">
          <div className="velvet-kicker">
            <span className="kicker-main">
              <span>VELVET ROOM</span>
            </span>
            <span className="kicker-sub">
              <span>COMPENDIUM LOG</span>
            </span>
          </div>
          <h1 className="velvet-hero-title" id="velvet-title">
            <span className="velvet-title-lead">{title}</span>{' '}
            <span className="velvet-title-cutout">归档全书</span>
          </h1>
          <p className="velvet-hero-desc">
            跨越梦与现实、意识与无意识的夹缝，按时间坐标收录每一份技术手记、工程实践与日常思考切片。随时翻阅往日轨迹，唤醒沉睡的灵感。
          </p>
          <div className="velvet-hero-metrics" aria-label="归档统计指标">
            {stats.map(([label, value]) => (
              <div className="metric-chip" key={label}>
                <span className="metric-chip-val">{value}</span>
                <span className="metric-chip-label">{label}</span>
              </div>
            ))}
          </div>
        </div>
        <div className="velvet-hero-aside" aria-hidden="true">
          <div className="velvet-seal-plate">
            <svg className="seal-butterfly" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 10.6C10.5 6.8 6.4 4.2 3.3 5.4c-1.8.7-1.6 3.5.3 5.2 1.2 1.1 2.7 1.6 4.1 1.7-1.6.5-2.9 1.7-2.7 3.5.2 1.8 2.4 2.8 4.4 1.5 1.1-.7 1.9-1.9 2.6-3.2.7 1.3 1.5 2.5 2.6 3.2 2 1.3 4.2.3 4.4-1.5.2-1.8-1.1-3-2.7-3.5 1.4-.1 2.9-.6 4.1-1.7 1.9-1.7 2.1-4.5.3-5.2-3.1-1.2-7.2 1.4-8.7 5.2z" />
            </svg>
            <div className="seal-text">
              <span className="seal-en">VELVET ARCHIVE · P5R</span>
              <span className="seal-zh">囚徒手记 · 蓝蝶守望</span>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function YearBanner({ group, visible }: { group: Year; visible: number }) {
  const peak = Math.max(...group.counts, 2);
  return (
    <header className="year-banner">
      <div className="year-head-left">
        <div className="year-plate">
          <span>{group.year}</span>
        </div>
        <span className="year-count">
          本年收录 <strong>{pad(visible)}</strong> 篇
        </span>
      </div>
      <div className="month-pulse" aria-label="12个月发布活跃度">
        <span className="month-pulse-label">12M PULSE</span>
        <div className="month-cells">
          {group.counts.map((count, index) => (
            <span
              className={`month-cell${count === peak ? ' is-peak' : count ? ' is-active' : ''}`}
              key={index}
              title={`${index + 1}月：${count} 篇`}
            />
          ))}
        </div>
      </div>
    </header>
  );
}

function TimelineEntry({
  entry,
  tag,
  category,
  onTag,
  onCategory,
}: {
  entry: Entry;
  tag: string;
  category: string;
  onTag: (value: string) => void;
  onCategory: (value: string) => void;
}) {
  return (
    <div className="timeline-row">
      <time className="date-badge" aria-label={entry.date} dateTime={entry.date}>
        <span className="date-month">{months[Number(entry.month) - 1]}</span>
        <span className="date-day">{entry.day}</span>
        <span className="date-week">{entry.weekday}</span>
      </time>
      <article className={`entry-card${entry.cover ? ' has-cover' : ''}`}>
        <div>
          <div className="entry-meta">
            <span className="entry-index">ARCANA NO.{entry.index}</span>
            <button
              className="entry-cat"
              type="button"
              aria-pressed={category === entry.category}
              onClick={() => onCategory(entry.category)}
            >
              <span>{entry.category}</span>
            </button>
            <span>约 {entry.minutes} 分钟阅读</span>
            {entry.updatedDate && entry.updatedDate !== entry.date && (
              <span>
                修订 <time dateTime={entry.updatedDate}>{entry.updatedDate}</time>
              </span>
            )}
          </div>
          <h2 className="entry-title">
            <a href={entry.url}>{entry.title}</a>
          </h2>
          {entry.summary && <p className="entry-excerpt">{entry.summary}</p>}
          {entry.tags.length > 0 && (
            <div className="entry-tags">
              {entry.tags.map((item) => (
                <button
                  className={`entry-tag-btn${tag === item ? ' is-active' : ''}`}
                  type="button"
                  key={item}
                  aria-pressed={tag === item}
                  onClick={() => onTag(item)}
                >
                  #{item}
                </button>
              ))}
            </div>
          )}
        </div>
        {entry.cover && (
          <a className="entry-cover-wrap" href={entry.url} aria-label={`阅读《${entry.title}》`}>
            <img src={entry.cover} alt={`${entry.title} 封面`} loading="lazy" decoding="async" />
          </a>
        )}
      </article>
    </div>
  );
}

function CompendiumEntry({ entry }: { entry: Entry }) {
  return (
    <a className="compendium-row" href={entry.url}>
      <span className="comp-no">NO.{entry.index}</span>
      <time className="comp-date" dateTime={entry.date}>
        {entry.month}.{entry.day}
      </time>
      <span className="comp-cat">
        <span>{entry.category}</span>
      </span>
      <span className="comp-title-wrap">
        <span className="comp-title">{entry.title}</span>
      </span>
      <span className="comp-readtime">{entry.minutes} MIN</span>
    </a>
  );
}

function ArchiveSidebar({
  total,
  years,
  tags,
  filters,
  onYear,
  onTag,
}: {
  total: number;
  years: Year[];
  tags: Count[];
  filters: Filters;
  onYear: (value: string) => void;
  onTag: (value: string) => void;
}) {
  const openSearch = useAppSetAtom(searchOpenAtom);
  const maxYear = Math.max(1, ...years.map((group) => group.entries.length));
  return (
    <aside className="archive-sidebar" aria-label="天鹅绒全书索引与统计">
      <div className="compendium-panel">
        <div className="compendium-art-head">
          <img
            src={`${themeImage}/artwork/velvet-compendium.jpg`}
            alt="天鹅绒房间摊开的蓝金全书与发光蓝蝶"
            loading="eager"
          />
          <div className="compendium-art-overlay">
            <h2 className="compendium-art-title">VELVET COMPENDIUM</h2>
            <span className="compendium-art-badge">
              <span>{pad(total)} ENTRIES</span>
            </span>
          </div>
        </div>
        <div className="compendium-body">
          {years.length > 0 && (
            <div>
              <div className="panel-section-label">
                <span>年度输出节奏 · YEAR PULSE</span>
                <span>点击筛年份</span>
              </div>
              <div className="year-bars">
                {years.map(({ year, entries }) => (
                  <button
                    className={`year-bar-btn${filters.year === year ? ' is-active' : ''}`}
                    type="button"
                    key={year}
                    aria-pressed={filters.year === year}
                    onClick={() => onYear(year)}
                  >
                    <span className="year-bar-label">{year}</span>
                    <span className="year-bar-track" aria-hidden="true">
                      <span
                        className="year-bar-fill"
                        style={{
                          inlineSize: `${Math.max(18, Math.round((entries.length / maxYear) * 100))}%`,
                        }}
                      />
                    </span>
                    <span className="year-bar-count">{pad(entries.length)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
          {tags.length > 0 && (
            <div>
              <div className="panel-section-label">
                <span>高频标签速滤 · HOT TAGS</span>
                <span>共 {tags.length} 项</span>
              </div>
              <div className="cloud-tags">
                {tags.map(({ name, count }) => (
                  <button
                    className={`cloud-tag-btn${filters.tag === name ? ' is-active' : ''}`}
                    type="button"
                    key={name}
                    aria-pressed={filters.tag === name}
                    onClick={() => onTag(name)}
                  >
                    <span>#{name}</span>
                    <small>{count}</small>
                  </button>
                ))}
              </div>
            </div>
          )}
          <button className="panel-search-btn" type="button" onClick={() => openSearch(true)}>
            <span>唤起全站全书检索…</span>
            <kbd>⌘K /</kbd>
          </button>
        </div>
      </div>
      <div className="keeper-note">
        <span className="keeper-kicker">KEEPER'S RECORD · 馆藏说明</span>
        <p>
          所有条目均按发布日期倒序收录于天鹅绒全书。左侧日历牌标示发布日与星期，带封面文章自动呈现斜切装帧配图。可随时切换「紧凑名录」，或使用右上角外观按钮切换昼夜模式。
        </p>
      </div>
    </aside>
  );
}

export default function Archive({
  posts,
  initialYear = '',
  initialMonth = '',
}: {
  posts: Post[];
  initialYear?: string;
  initialMonth?: string;
}) {
  const [filters, setFilters] = useState<Filters>({
    ...emptyFilters,
    year: initialYear,
    month: initialMonth,
  });
  const [view, setView] = useState<View>('timeline');
  const input = useRef<HTMLInputElement>(null);
  const reduceMotion = useReducedMotion();
  const entries = posts.map(archiveEntry);
  const years = groupYears(entries);
  const categoryCounts = new Map<string, number>();
  const tagCounts = new Map<string, number>();
  for (const entry of entries) {
    categoryCounts.set(entry.category, (categoryCounts.get(entry.category) ?? 0) + 1);
    for (const tag of entry.tags) tagCounts.set(tag, (tagCounts.get(tag) ?? 0) + 1);
  }
  const categories = rankCounts(categoryCounts);
  const tags = rankCounts(tagCounts);
  const query = filters.query.trim().toLowerCase();
  const matchingEntries = entries.filter(
    (entry) =>
      (!filters.year || entry.year === filters.year) &&
      (!filters.month || entry.month === filters.month) &&
      (!filters.category || entry.category === filters.category) &&
      (!filters.tag || entry.tags.includes(filters.tag)) &&
      entry.keywords.includes(query),
  );
  const matchedYears = new Map(groupYears(matchingEntries).map(({ year, entries }) => [year, entries]));
  const activeFilter = formatMatch(filters);
  const heroTitle = initialMonth
    ? `${initialYear}.${initialMonth}`
    : initialYear
      ? `${initialYear} 年`
      : '天鹅绒';

  useEffect(() => {
    try {
      if (sessionStorage.getItem(viewKey) === 'compendium') setView('compendium');
    } catch {
      /* Use the default view when storage is unavailable. */
    }
  }, []);

  function changeView(next: View) {
    setView(next);
    try {
      sessionStorage.setItem(viewKey, next);
    } catch {
      /* Keep the selected view for this page. */
    }
  }

  function selectYear(year: string) {
    setFilters((current) => ({ ...current, year: current.year === year ? '' : year, month: '' }));
  }
  function chooseFilter(key: 'category' | 'tag', value: string) {
    setFilters((current) => ({ ...current, [key]: current[key] === value ? '' : value }));
  }
  function resetFilters() {
    setFilters(emptyFilters);
    input.current?.focus({ preventScroll: true });
  }

  return (
    <>
      <ArchiveHero
        title={heroTitle}
        total={entries.length}
        years={years}
        tagCount={tags.length}
        latest={entries[0]?.date}
      />
      <section
        className="wrap archive-shell"
        id="velvet-archive-app"
        data-view={view}
        aria-label="全书归档工作台"
      >
        <div className="compendium-hud" role="region" aria-label="归档筛选与视图控制">
          <div className="hud-filters">
            <div className="hud-group" role="group" aria-label="按年份筛选">
              <span className="hud-group-label" aria-hidden="true">
                YEAR
              </span>
              {[{ year: '', entries }, ...years].map(({ year, entries }) => (
                <button
                  className="velvet-chip"
                  type="button"
                  key={year}
                  aria-pressed={filters.year === year}
                  onClick={() => selectYear(year)}
                >
                  <span>
                    {year || '全部'} <small>{entries.length}</small>
                  </span>
                </button>
              ))}
            </div>
            <div className="hud-group" role="group" aria-label="按分类筛选">
              <span className="hud-group-label" aria-hidden="true">
                CAT
              </span>
              <button
                className="velvet-chip"
                type="button"
                aria-pressed={!filters.category}
                onClick={() => chooseFilter('category', '')}
              >
                <span>全部分类</span>
              </button>
              {categories.map(({ name, count }) => (
                <button
                  className="velvet-chip"
                  type="button"
                  key={name}
                  aria-pressed={filters.category === name}
                  onClick={() => chooseFilter('category', name)}
                >
                  <span>
                    {name} <small>{count}</small>
                  </span>
                </button>
              ))}
            </div>
          </div>
          <div className="hud-tools">
            <div className="inline-filter-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                <circle cx="11" cy="11" r="7.5" />
                <path d="M20.5 20.5L16.5 16.5" />
              </svg>
              <input
                className="inline-filter-input"
                type="search"
                ref={input}
                aria-label="页内关键词快筛"
                placeholder="快筛标题 / 标签 / 摘要…"
                autoComplete="off"
                value={filters.query}
                onChange={(event) => {
                  const query = event.target.value;
                  setFilters((current) => ({ ...current, query }));
                }}
              />
              <button
                className="inline-filter-clear"
                type="button"
                hidden={!filters.query}
                aria-label="清空关键词"
                onClick={() => {
                  setFilters((current) => ({ ...current, query: '' }));
                  input.current?.focus();
                }}
              >
                ✕
              </button>
            </div>
            <div className="view-switcher" role="group" aria-label="归档视图模式">
              {(Object.keys(views) as View[]).map((mode) => (
                <button
                  className="view-btn"
                  type="button"
                  aria-pressed={view === mode}
                  key={mode}
                  onClick={() => changeView(mode)}
                >
                  <span>{views[mode]}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
        <div className="active-filter-bar" hidden={!activeFilter}>
          <span role="status">
            {activeFilter &&
              `当前筛选（${activeFilter}）— 命中 ${matchingEntries.length} / ${entries.length} 篇条目`}
          </span>
          <button className="active-filter-reset" type="button" onClick={resetFilters}>
            重置全部筛选 ✕
          </button>
        </div>
        <div className="archive-workspace">
          <div className="archive-stream">
            {years.map((group) => {
              const visible = matchedYears.get(group.year);
              if (!visible?.length) return null;
              return (
                <section className="year-section" key={group.year} aria-label={`${group.year} 年归档`}>
                  <YearBanner group={group} visible={visible.length} />
                  <motion.div
                    key={view}
                    className={view === 'timeline' ? 'timeline-list' : 'compendium-list'}
                    initial={view === 'timeline' || reduceMotion ? false : { opacity: 0.64 }}
                    animate={{ opacity: 1 }}
                    transition={{ duration: 0.2 }}
                  >
                    {visible.map((entry) =>
                      view === 'timeline' ? (
                        <TimelineEntry
                          key={entry.url}
                          entry={entry}
                          tag={filters.tag}
                          category={filters.category}
                          onTag={(tag) => chooseFilter('tag', tag)}
                          onCategory={(category) => chooseFilter('category', category)}
                        />
                      ) : (
                        <CompendiumEntry key={entry.url} entry={entry} />
                      ),
                    )}
                  </motion.div>
                </section>
              );
            })}
            {!matchingEntries.length && (
              <div className="velvet-empty-state">
                {entries.length ? (
                  <>
                    <h3>全书中暂无匹配条目</h3>
                    <p>当前筛选条件下没有找到对应的文章记录，可以放宽年份、分类或清空搜索关键词。</p>
                    <button className="empty-reset-btn" type="button" onClick={resetFilters}>
                      <span>恢复全部收录条目</span>
                    </button>
                  </>
                ) : (
                  <>
                    <h3>天鹅绒全书尚未收录条目</h3>
                    <p>还没有发布文章，待落笔成章后将按时间坐标自动收录于此。</p>
                  </>
                )}
              </div>
            )}
          </div>
          <ArchiveSidebar
            total={entries.length}
            years={years}
            tags={tags}
            filters={filters}
            onYear={selectYear}
            onTag={(tag) => chooseFilter('tag', tag)}
          />
        </div>
      </section>
    </>
  );
}

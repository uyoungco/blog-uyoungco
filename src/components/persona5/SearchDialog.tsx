import { motion, useReducedMotion } from 'motion/react';
import { useEffect, useRef, useState } from 'react';
import { searchOpenAtom, searchQueryAtom, useAppAtom } from './state';
import type { Post } from '../../data/posts';

type SearchEntry = Pick<Post, 'url' | 'title' | 'description' | 'date' | 'categories' | 'tags'> & {
  body: string;
};

export default function SearchDialog() {
  const [open, setOpen] = useAppAtom(searchOpenAtom);
  const [query, setQuery] = useAppAtom(searchQueryAtom);
  const [entries, setEntries] = useState<SearchEntry[] | null>(null);
  const [error, setError] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    const element = dialog.current;
    if (open && element && !element.open) {
      element.showModal();
      input.current?.focus();
    } else if (!open && element?.open) element.close();
  }, [open]);

  useEffect(() => {
    if (!open || entries) return;
    const controller = new AbortController();
    setError(false);
    fetch('/search.json', { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Search index unavailable');
        return response.json() as Promise<SearchEntry[]>;
      })
      .then(setEntries)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [open, entries, attempt]);

  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const search = words.length
    ? entries
        ?.flatMap((entry) => {
          const title = entry.title.toLowerCase();
          const labels = [...entry.categories, ...entry.tags].join(' ').toLowerCase();
          const text = `${title} ${labels} ${entry.description.toLowerCase()} ${entry.body.toLowerCase()}`;
          if (!words.every((word) => text.includes(word))) return [];
          const score = words.reduce(
            (total, word) => total + Number(title.includes(word)) * 4 + Number(labels.includes(word)) * 2,
            0,
          );
          const offset = Math.max(0, entry.body.toLowerCase().indexOf(words[0]) - 24);
          const end = offset + 110;
          const snippet = entry.body
            ? `${offset ? '…' : ''}${entry.body.slice(offset, end)}${end < entry.body.length ? '…' : ''}`
            : entry.description;
          return [{ entry, score, snippet }];
        })
        .sort((a, b) => b.score - a.score)
    : undefined;

  return (
    <dialog
      ref={dialog}
      id="search-dialog"
      className="search-dialog"
      aria-labelledby="search-title"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        setOpen(false);
      }}
      onCancel={(event) => {
        event.preventDefault();
        setOpen(false);
      }}
      onClose={() => {
        if (!dialog.current?.open) setOpen(false);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) setOpen(false);
      }}
    >
      {open && (
        <motion.div initial={reduceMotion ? false : { opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
          <div className="search-heading">
            <h2 id="search-title">
              <span aria-hidden="true">SEARCH</span>全站预告检索
            </h2>
            <button
              className="search-close"
              type="button"
              aria-label="关闭搜索"
              onClick={() => setOpen(false)}
            >
              ESC ✕
            </button>
          </div>
          <form
            className="search-form"
            role="search"
            onSubmit={(event) => {
              event.preventDefault();
              if (error) setAttempt((count) => count + 1);
            }}
          >
            <label className="sr-only" htmlFor="search-input">
              搜索关键词
            </label>
            <input
              ref={input}
              id="search-input"
              className="search-input"
              type="search"
              placeholder="输入关键词，例如 Go、Docker、Jenkins、Hexo…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              autoComplete="off"
            />
          </form>
          <p className="search-status" role="status">
            {error
              ? '搜索索引加载失败，按回车重试。'
              : !words.length
                ? '可搜索标题、正文、分类和标签'
                : !search
                  ? '正在搜索…'
                  : search.length
                    ? `找到 ${search.length} 篇文章${search.length > 30 ? '（显示前 30 篇）' : ''}`
                    : '未找到相关文章，试试其他关键词'}
          </p>
          <ol className="search-results">
            {search?.slice(0, 30).map(({ entry, snippet }) => (
              <li key={entry.url}>
                <a href={entry.url} onClick={() => setOpen(false)}>
                  <strong>{entry.title}</strong>
                  <small>
                    {[entry.date, ...entry.categories, ...entry.tags.map((tag) => `#${tag}`)].join(' · ')}
                  </small>
                  <p>{snippet}</p>
                </a>
              </li>
            ))}
          </ol>
        </motion.div>
      )}
    </dialog>
  );
}

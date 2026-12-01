import { useEffect, useRef, useState } from 'react';

export default function CopyButton({
  value,
  className,
  label = '复制',
}: {
  value: string;
  className?: string;
  label?: string;
}) {
  const [status, setStatus] = useState('');
  const reset = useRef<number>(undefined);
  useEffect(() => () => window.clearTimeout(reset.current), []);

  async function copy() {
    window.clearTimeout(reset.current);
    try {
      await navigator.clipboard.writeText(value);
      setStatus('已复制');
    } catch {
      setStatus('复制失败');
    }
    reset.current = window.setTimeout(() => setStatus(''), 2000);
  }

  return (
    <button type="button" className={className} onClick={copy}>
      <span aria-live="polite">{status || label}</span>
    </button>
  );
}
